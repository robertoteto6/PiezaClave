import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {test, expect} from '@playwright/test';
import {savedBuildLimit} from '../public/builder-common.js';
import {server} from '../server.mjs';
import {bottleneckPage} from '../scripts/generate-static.mjs';
import {realProducts,realPageSize,realBrands,serializeRealBuildFile,catalogBuildUrl} from '../public/real-catalog.js';
import {exampleBuilds} from '../public/example-builds.js';
import {fixedBuilds,fixedExamplesModule} from '../test/fixtures/fixed-builds.js';

let url;
test.beforeAll(async ()=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  url='http://127.0.0.1:'+server.address().port;
});
// En paralelo un proceso puede repetir el arranque: el servidor se cierra al acabar cada tanda.
test.afterAll(async ()=>{
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
});
test.beforeEach(async ({page,context})=>{
  // Nada sale a internet: las pruebas no dependen de webs ajenas ni cuentan en la
  // analítica. Las fotos de tienda se sustituyen por un marcador; lo demás se corta.
  // Una prueba que necesite otra respuesta registra su ruta, que tiene prioridad.
  // El consentimiento se presupone rechazado para que el aviso no tape los controles.
  await context.route(/^https:\/\//,route=>route.request().resourceType()==='image'
    ?route.fulfill({contentType:'image/svg+xml',body:photoStub})
    :route.abort());
  await page.addInitScript(()=>{try{localStorage.setItem('piezaclave-consent-v1','denied');}catch{}});
  // Ejemplos fijos: los publicados cambian con las ofertas y tienen sus propias pruebas.
  await page.route(examplesFile,route=>route.fulfill({contentType:'text/javascript',body:fixedExamplesModule()}));
});
const examplesFile='**/example-builds.js*';
const photoStub='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#ddd"/></svg>';
// Marca para las pruebas que fijan su propio ancho antes de cargar la página: en
// «movil-estrecho» harían exactamente lo mismo que en «movil», así que allí no se repiten.
const anchoPropio={tag:'@ancho-propio'};

// Gráfica que, en el ejemplo «Compacto · Mini-ITX», no tiene conflictos pero deja
// medidas por confirmar (altura y grosor sin documentar). Si un lote del catálogo
// documenta esas medidas, hay que elegir otra con ese mismo perfil.
const pendingGpu={query:'Swift Radeon RX 9070 XT Dual Fan',choose:/Elegir XFX Swift Radeon RX 9070 XT Dual Fan/};

// Desde el rediseño v3.46 (diseño C) los paneles secundarios de la portada viven
// fuera del flujo: se abren bajo demanda en una ventana modal (#dc-backdrop) a la
// que se mueven mientras están abiertos. Estas ayudas usan los mismos accesos que
// una persona (portada, cuadros KPI y barra de herramientas) y esperan a que la
// ventana quede abierta antes de seguir.
const modalBackdrop=page=>page.locator('#dc-backdrop');
const modalClose=page=>page.locator('#dc-modal-close');
async function openModalWith(page,panel,trigger){
  if(await panel.evaluate(el=>el.classList.contains('dc-modal-open')))return panel;
  // Los accesos quedan tapados por otra ventana abierta: se cierra antes.
  if(await modalBackdrop(page).isVisible())await closeModal(page);
  await trigger.click();
  await expect(panel).toHaveClass(/\bdc-modal-open\b/);
  await expect(modalBackdrop(page)).toBeVisible();
  return panel;
}
// Tarjeta de un ejemplo aunque su ventana esté cerrada (para leer su estado).
const presetButton=(page,name)=>page.locator('.real-builder-presets').getByRole('button',{name,exact:true,includeHidden:true});
async function openPresets(page){
  return openModalWith(page,page.locator('.real-builder-presets'),page.locator('.build-start a[href="#real-presets-title"]'));
}
const reviewTriggers={compat:'.real-builder-check',clearances:'#kpi-clearance-btn',saved:'#cover-tool-saved',output:'#real-output-jump'};
// Desde el aviso de una pieza, la revisión enseña la lista exacta de conflictos.
async function openConflict(page,type){
  await page.locator('.real-slot-review[data-review-type="'+type+'"]').press('Enter');
  await expect(page.locator('#real-review-conflicts-title')).toBeVisible();
}
async function openReview(page,tab='compat'){
  const panel=page.locator('.cart.real-build');
  if(await panel.getAttribute('data-dc-tab')!==tab||!await panel.evaluate(el=>el.classList.contains('dc-modal-open'))){
    if(await modalBackdrop(page).isVisible())await closeModal(page);
    await page.locator(reviewTriggers[tab]).click();
  }
  await expect(panel).toHaveAttribute('data-dc-tab',tab);
  await expect(modalBackdrop(page)).toBeVisible();
  return panel;
}
// Lo menos usado de cada panel vive en un desplegable cerrado.
async function openDetails(details){
  if(await details.getAttribute('open')===null)await details.locator(':scope > summary').click();
  await expect(details).toHaveAttribute('open','');
}
// El botón de una ficha dice «Elegir X» y pasa a «Elegida: X» cuando ya está montada.
const pickButton=(scope,name)=>scope.getByRole('button',{name:new RegExp('(Elegir|Elegida:) '+name)});
// Comparar, probar y ver tiendas quedan en «Más opciones» dentro de cada tarjeta.
async function inMore(button){
  const more=button.locator('xpath=ancestor::details[contains(@class,"real-card-more")]');
  if(await more.getAttribute('open')===null)await more.locator(':scope > summary').press('Enter');
  await expect(more).toHaveAttribute('open','');
  return button;
}
const cardAction=(scope,options)=>inMore(scope.getByRole('button',{...options,includeHidden:true}));
async function openGaming(page){
  const panel=await openModalWith(page,page.locator('#gaming'),page.locator('#cover-tool-fps'));
  await openDetails(page.locator('#game-advanced'));
  await openDetails(page.locator('#game-ranking'));
  return panel;
}
async function openBudget(page){
  const panel=await openModalWith(page,page.locator('#personal-budget'),page.locator('#kpi-budget-btn'));
  await openDetails(page.locator('#personal-own'));
  return panel;
}
async function openEnergy(page){
  return openModalWith(page,page.locator('#energy'),page.locator('#kpi-energy-btn'));
}
async function activeReviewTab(page){
  const panel=page.locator('.cart.real-build');
  return await panel.evaluate(el=>el.classList.contains('dc-modal-open')?el.dataset.dcTab||'compat':'');
}
async function usePreset(page,card,how='press'){
  // Si había una pestaña de revisión abierta (p. ej. Mis montajes), se vuelve a ella
  // tras cargar el ejemplo, como haría una persona; si no, se deja el catálogo a la vista.
  const tab=await activeReviewTab(page);
  await openPresets(page);
  if(how==='click')await card.click();
  else if(how==='tap')await card.tap();
  else await card.press('Enter');
  await closeModal(page);
  await openCatalog(page);
  if(tab)await openReview(page,tab);
}
async function applyPreset(page,name,how='press'){
  // Carga un ejemplo desde su ventana; ver usePreset.
  const card=presetButton(page,name);
  await usePreset(page,card,how);
  await expect(card).toHaveAttribute('aria-pressed','true');
}
async function openSummary(page){
  // «Tus piezas» es un desplegable dentro de la ventana de revisión.
  await openReview(page,'compat');
  const panel=page.locator('#real-summary-panel');
  if(await panel.getAttribute('open')===null)await panel.locator(':scope > summary').click();
  await expect(panel).toHaveAttribute('open','');
}
// Desde que las fichas muestran filas de datos en lugar del resumen en una línea,
// se localiza la tarjeta por su identificador y se lee el valor de una fila.
const partCard=(scope,id)=>scope.locator('#real-parts article:has([data-compare-id="'+id+'"])');
// La caja de un elemento visible. Si la vista se repinta justo al medirlo, boundingBox()
// devuelve null: se vuelve a medir en lugar de fallar al leer sus lados.
async function boxOf(locator){
  let box=null;
  await expect.poll(async ()=>Boolean(box=await locator.boundingBox())).toBe(true);
  return box;
}
// Dos cajas no se pisan: una queda a la izquierda o encima de la otra.
const apart=(a,b)=>a.x+a.width<=b.x+1||b.x+b.width<=a.x+1||a.y+a.height<=b.y+1||b.y+b.height<=a.y+1;
const specValue=(card,label)=>card.locator('dt').filter({hasText:new RegExp('^'+label+'$')}).locator('xpath=following-sibling::dd[1]');
async function closeModal(page){
  // Algunas acciones (p. ej. cargar un ejemplo mientras se cambia una pieza) ya cierran la ventana.
  if(await modalClose(page).isVisible())await modalClose(page).click();
  await expect(modalBackdrop(page)).toBeHidden();
}
async function openCatalog(page){
  // El catálogo queda detrás de cualquier ventana (p. ej. la abierta por un enlace directo).
  if(await modalBackdrop(page).isVisible())await closeModal(page);
  const toggle=page.locator('#real-catalog-toggle');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
}
test('la PWA permite reintentar la misma URL sin servir precios sin conexión',async ({page,context})=>{
  await page.goto(url+'/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const target=url+'/?prueba=pwa#real-builder';
  await context.setOffline(true);
  await page.goto(target);
  await expect(page.getByRole('heading',{name:'Sin conexión'})).toBeVisible();
  expect(await page.evaluate(() => fetch('/price-data.js').then(() => true, () => false))).toBe(false);
  await context.setOffline(false);
  await page.getByRole('button',{name:'Reintentar'}).click();
  await expect(page.locator('#real-build-slots .real-slot')).toHaveCount(8);
  await expect(page).toHaveURL(target);
});
test('el catálogo y los benchmarks cargan de forma diferida con módulos versionados',async ({page})=>{
  const requested=[];
  await page.route(/\.js(?:\?[^#]*)?$/,route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    const revision=resource.searchParams.get('v');
    requested.push({path:resource.pathname,revision});
    return revision?route.fallback():route.abort();
  });
  await page.goto(url+'/');
  await expect(page.locator('#real-build-slots .real-slot')).toHaveCount(8);
  const app=new URL(await page.locator('script[type=module]').getAttribute('src'),url);
  const version=app.searchParams.get('v');
  const hasPath=path=>requested.some(entry=>entry.path===path);
  expect(new Set(requested.map(entry=>entry.revision))).toEqual(new Set([version]));
  for(const path of ['/real-cpu-data.js','/real-gpu-data.js','/real-board-data.js','/real-ram-data.js','/real-ssd-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js','/real-image-cpu-data.js','/real-image-gpu-data.js','/real-image-board-data.js','/real-image-ram-data.js','/real-image-ssd-data.js','/real-image-psu-data.js','/real-image-case-data.js','/real-image-cooler-data.js','/gaming.js','/gaming-data.js','/gaming-campaigns.js','/cpu-gaming.js']){
    expect(hasPath(path)).toBe(false);
  }
  await page.locator('#real-quick-search-input').fill('RTX');
  await expect(page.locator('#real-coverage')).toHaveText(realProducts.length+' fichas documentadas · '+realBrands.length+' marcas');
  await page.keyboard.press('Escape');
  for(const path of ['/real-cpu-data.js','/real-gpu-data.js','/real-board-data.js','/real-ram-data.js','/real-ssd-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js','/real-image-cpu-data.js','/real-image-gpu-data.js','/real-image-board-data.js','/real-image-ram-data.js','/real-image-ssd-data.js','/real-image-psu-data.js','/real-image-case-data.js','/real-image-cooler-data.js']){
    expect(hasPath(path)).toBe(true);
  }
  // Los complementos de especificaciones van con el arranque, en un solo módulo.
  expect(requested.filter(entry=>entry.path==='/catalog-spec-overlays.js')).toHaveLength(1);
  const fields=await page.evaluate(async revision=>{
    const {realById}=await import('/real-catalog-core.js?v='+revision);
    return {
      chipset:realById.get('msi-pro-b650m-a-wifi').spec.chipset,
      ean:realById.get('msi-b850m-gaming-wifi6e').ean
    };
  },version);
  expect(fields).toEqual({chipset:'B650',ean:'4711377399807'});
  expect(hasPath('/cpu-gaming.js')).toBe(false);
  await openGaming(page);
  await expect(page.locator('#gaming')).toHaveAttribute('open','');
  await page.locator('#cpu-mode').click();
  await expect(page.locator('#cpu-controls')).toBeVisible();
  await expect(page.locator('#game-answer')).toContainText('FPS');
  for(const path of ['/gaming.js','/gaming-data.js','/gaming-campaigns.js','/cpu-gaming.js']){
    expect(hasPath(path)).toBe(true);
  }
  expect(new Set(requested.map(entry=>entry.revision))).toEqual(new Set([version]));
});

test('el ejemplo 4K carga solo los bloques que faltan y se puede deshacer',async ({page})=>{
  const requested=[];
  await page.route(/\.js(?:\?[^#]*)?$/,route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    requested.push(resource.pathname);
    return route.fallback();
  });
  await page.goto(url+'/#real-builder');
  const slots=page.locator('#real-build-slots .real-slot-model');
  await expect(slots).toHaveCount(8);
  const chunks=['/real-cpu-data.js','/real-gpu-data.js','/real-board-data.js','/real-ram-data.js','/real-ssd-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js'];
  for(const path of chunks)expect(requested).not.toContain(path);
  // Al abrir la ventana se piden las piezas que faltan, para enseñar los precios.
  await openPresets(page);
  const presets=page.getByRole('group',{name:'Montajes de ejemplo'});
  const before=await slots.allTextContents();
  const am5=presets.getByRole('button',{name:'Gaming 1440p · AM5',exact:true});
  const card=presets.getByRole('button',{name:'Gaming 4K · AM5',exact:true});
  await expect(card).toHaveAccessibleDescription('Para 4K RTX 5080 · 32 GB DDR5');
  await expect(card.getByText('En uso',{exact:true})).toBeHidden();
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed','true');
  await expect(card).not.toHaveAttribute('aria-busy','true');
  await expect(page.locator('#real-slot-gpu')).toContainText('RTX 5080');
  await expect(page.locator('#real-preset-status')).toHaveText('Ejemplo cargado: Gaming 4K · AM5.');
  await expect(page.locator('#real-preset-undo')).toBeVisible();
  await expect(card.getByText('En uso',{exact:true})).toBeVisible();
  await expect(am5).toHaveAttribute('aria-pressed','false');
  for(const path of ['/real-gpu-data.js','/real-board-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js'])expect(requested).toContain(path);
  for(const path of ['/real-cpu-data.js','/real-ram-data.js','/real-ssd-data.js'])expect(requested).not.toContain(path);
  await page.locator('#real-preset-undo').press('Enter');
  await expect(page.locator('#real-preset-status')).toHaveText('Montaje anterior recuperado.');
  await expect(am5).toHaveAttribute('aria-pressed','true');
  await expect(card).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('#real-preset-undo')).toBeHidden();
  expect(await slots.allTextContents()).toEqual(before);
});

test('la vista previa 4K espera a los bloques que faltan sin cambiar el montaje y después aplica',async ({page})=>{
  const delayed=new Set(['/real-gpu-data.js','/real-board-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js']);
  const requested=[];
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route(/\.js(?:\?[^#]*)?$/,async route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    if(delayed.has(resource.pathname)){
      requested.push(resource.pathname);
      await gate;
    }
    return route.fallback();
  });
  await page.goto(url+'/#real-builder');
  await openPresets(page);
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  const preview=page.locator('#real-preset-preview');
  const choose=preview.getByRole('combobox',{name:'Ejemplo para comparar'});
  const count=preview.locator('#real-preset-preview-count');
  const apply=preview.getByRole('button',{name:'Usar este PC',exact:true});
  await page.locator('#real-preset-preview-toggle').press('Enter');
  await choose.selectOption('4k');
  await expect(count).toHaveText('Cargando ejemplo…');
  await expect(apply).toBeDisabled();
  await expect(apply).toHaveAttribute('aria-busy','true');
  await expect(preview.getByRole('list',{name:'Piezas que cambiarían'})).toBeHidden();
  expect(await slots.allTextContents()).toEqual(before);
  await expect.poll(()=>requested.length).toBe(5);
  release();
  await expect(count).toHaveText('Cambiarían 8 de 8 piezas.');
  await expect(apply).toBeEnabled();
  await expect(apply).not.toHaveAttribute('aria-busy','true');
  const list=preview.getByRole('list',{name:'Piezas que cambiarían'});
  await expect(list.getByRole('listitem')).toHaveCount(8);
  await expect(list).toContainText('MSI GeForce RTX 5080 16G GAMING TRIO OC');
  await expect(list).toContainText('Fractal Design North XL Charcoal Black TG');
  expect(await slots.allTextContents()).toEqual(before);
  const card=presetButton(page,'Gaming 4K · AM5');
  await apply.press('Enter');
  await expect(preview).not.toHaveAttribute('open','');
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#real-preset-status')).toHaveText('Ejemplo cargado: Gaming 4K · AM5.');
  await expect(page.locator('#real-preset-undo')).toBeVisible();
  await expect(page.locator('#real-slot-gpu')).toContainText('RTX 5080');
});

test('si falla la carga del ejemplo 4K no se aplica el montaje ni queda ocupado',async ({page})=>{
  const delayed=new Set(['/real-gpu-data.js','/real-board-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js']);
  let failed=0;
  await page.route(/\.js(?:\?[^#]*)?$/,route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    if(delayed.has(resource.pathname)){
      failed++;
      return route.abort();
    }
    return route.fallback();
  });
  await page.goto(url+'/#real-builder');
  await openPresets(page);
  const card=presetButton(page,'Gaming 4K · AM5');
  const am5=presetButton(page,'Gaming 1440p · AM5');
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await card.click();
  await expect(page.locator('#real-preset-status')).toHaveText('No se pudo cargar el ejemplo. Comprueba tu conexión.');
  await expect(card).not.toHaveAttribute('aria-busy','true');
  await expect(card).toHaveAttribute('aria-pressed','false');
  await expect(am5).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#real-preset-undo')).toBeHidden();
  expect(await slots.allTextContents()).toEqual(before);
  expect(failed).toBeGreaterThan(0);
});

test('cambiar de ejemplo mientras 4K carga cancela la aplicación pendiente',async ({page})=>{
  const delayed=new Set(['/real-gpu-data.js','/real-board-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js']);
  const completed=[];
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route(/\.js(?:\?[^#]*)?$/,async route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    if(delayed.has(resource.pathname)){
      await gate;
      completed.push(resource.pathname);
    }
    return route.fallback();
  });
  await page.goto(url+'/#real-builder');
  await openPresets(page);
  const card4k=presetButton(page,'Gaming 4K · AM5');
  const cardAm4=presetButton(page,'Gaming 1080p · AM4');
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await card4k.click();
  await expect(page.locator('#real-preset-status')).toHaveText('Cargando ejemplo…');
  await expect(card4k).toHaveAttribute('aria-busy','true');
  await cardAm4.click();
  await expect(page.locator('#real-preset-status')).toHaveText('Ejemplo cargado: Gaming 1080p · AM4.');
  await expect(cardAm4).toHaveAttribute('aria-pressed','true');
  await expect(card4k).not.toHaveAttribute('aria-busy','true');
  await expect(card4k).toHaveAttribute('aria-pressed','false');
  const am4Models=await slots.allTextContents();
  expect(am4Models).not.toEqual(before);
  release();
  await expect.poll(()=>completed.length).toBe(5);
  await expect.poll(()=>page.locator('#real-brand option').count()).toBeGreaterThanOrEqual(62);
  await expect(page.locator('#real-preset-status')).toHaveText('Ejemplo cargado: Gaming 1080p · AM4.');
  await expect(card4k).toHaveAttribute('aria-pressed','false');
  await expect(card4k).not.toHaveAttribute('aria-busy','true');
  expect(await slots.allTextContents()).toEqual(am4Models);
});

test('si falla la vista previa 4K muestra el error sin reintentar en bucle y permite reintentar',async ({page})=>{
  const delayed=new Set(['/real-gpu-data.js','/real-board-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js']);
  let fail=true, attempts=0;
  await page.route(/\.js(?:\?[^#]*)?$/,route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    if(delayed.has(resource.pathname)){
      attempts++;
      if(fail)return route.abort();
    }
    return route.fallback();
  });
  await page.goto(url+'/#real-builder');
  await openPresets(page);
  const preview=page.locator('#real-preset-preview');
  const choose=preview.getByRole('combobox',{name:'Ejemplo para comparar'});
  const count=preview.locator('#real-preset-preview-count');
  const apply=preview.getByRole('button',{name:'Usar este PC',exact:true});
  await page.locator('#real-preset-preview-toggle').press('Enter');
  await choose.selectOption('4k');
  await expect(count).toHaveText('No se pudo cargar la vista previa. Comprueba tu conexión.');
  await expect(apply).toBeDisabled();
  await expect(apply).not.toHaveAttribute('aria-busy','true');
  const attemptsAfterFailure=attempts;
  await page.waitForTimeout(150);
  expect(attempts).toBe(attemptsAfterFailure);
  // Cinco al abrir la ventana y cinco al pedir la vista previa.
  expect(attemptsAfterFailure).toBeLessThanOrEqual(10);
  fail=false;
  await choose.selectOption('sff');
  await expect(count).toHaveText('Cambiarían 5 de 8 piezas.');
  await choose.selectOption('4k');
  await expect(count).toHaveText('Cambiarían 8 de 8 piezas.');
  await expect(apply).toBeEnabled();
});

test('cambiar de ejemplo en la vista previa mientras 4K carga no sobrescribe la vista',async ({page})=>{
  const delayed=new Set(['/real-gpu-data.js','/real-board-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js']);
  const completed=[];
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route(/\.js(?:\?[^#]*)?$/,async route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    if(delayed.has(resource.pathname)){
      await gate;
      completed.push(resource.pathname);
    }
    return route.fallback();
  });
  await page.goto(url+'/#real-builder');
  await openPresets(page);
  const preview=page.locator('#real-preset-preview');
  const choose=preview.getByRole('combobox',{name:'Ejemplo para comparar'});
  const count=preview.locator('#real-preset-preview-count');
  const apply=preview.getByRole('button',{name:'Usar este PC',exact:true});
  await page.locator('#real-preset-preview-toggle').press('Enter');
  await choose.selectOption('4k');
  await expect(count).toHaveText('Cargando ejemplo…');
  await choose.selectOption('sff');
  await expect(count).toHaveText('Cambiarían 5 de 8 piezas.');
  await expect(apply).toBeEnabled();
  await expect(apply).not.toHaveAttribute('aria-busy','true');
  release();
  await expect.poll(()=>completed.length).toBe(5);
  await expect(count).toHaveText('Cambiarían 5 de 8 piezas.');
  await expect(preview.getByRole('list',{name:'Piezas que cambiarían'}).getByRole('listitem')).toHaveCount(5);
});

test('pulsar el ejemplo ya activo mientras 4K carga cancela la aplicación pendiente',async ({page})=>{
  const delayed=new Set(['/real-gpu-data.js','/real-board-data.js','/real-psu-data.js','/real-case-data.js','/real-cooler-data.js']);
  const completed=[];
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route(/\.js(?:\?[^#]*)?$/,async route=>{
    const resource=new URL(route.request().url());
    if(resource.origin!==url)return route.fallback();
    if(delayed.has(resource.pathname)){
      await gate;
      completed.push(resource.pathname);
    }
    return route.fallback();
  });
  await page.goto(url+'/#real-builder');
  await openPresets(page);
  const card4k=presetButton(page,'Gaming 4K · AM5');
  const cardAm5=presetButton(page,'Gaming 1440p · AM5');
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await card4k.click();
  await expect(page.locator('#real-preset-status')).toHaveText('Cargando ejemplo…');
  await expect(card4k).toHaveAttribute('aria-busy','true');
  await cardAm5.click();
  await expect(card4k).not.toHaveAttribute('aria-busy','true');
  await expect(page.locator('#real-preset-status')).toHaveText('');
  release();
  await expect.poll(()=>completed.length).toBe(5);
  await expect.poll(()=>page.locator('#real-brand option').count()).toBeGreaterThanOrEqual(62);
  await expect(cardAm5).toHaveAttribute('aria-pressed','true');
  await expect(card4k).toHaveAttribute('aria-pressed','false');
  expect(await slots.allTextContents()).toEqual(before);
});

test('el buscador de cabecera abre la ficha completa del componente',async ({page})=>{
  // Las fichas estáticas no se commitean: las crea `node scripts/generate-static.mjs`
  // (paso previo de la CI). En local, sin generarlas, solo se omite esta prueba.
  test.skip(!existsSync(new URL('../public/procesadores/ryzen-9700x/index.html',import.meta.url)),'Fichas estáticas sin generar: ejecuta node scripts/generate-static.mjs');
  await page.goto(url+'/');
  const input=page.locator('#real-quick-search-input');
  await input.fill('9700X');
  const details=page.locator('#real-quick-search-results').getByRole('link',{name:/Ver ficha técnica de AMD Ryzen 7 9700X/});
  await expect(details).toHaveAttribute('href','/procesadores/ryzen-9700x/');
  await details.click();
  await expect(page).toHaveURL(/\/procesadores\/ryzen-9700x\/$/);
  await expect(page.locator('h1')).toHaveText('AMD Ryzen 7 9700X');
  await expect(page.locator('.part-specs')).toContainText('Especificaciones de AMD Ryzen 7 9700X');
});

test('el aviso de cookies permite elegir medición y publicidad por separado y reabrir la elección',async ({page})=>{
  // Este recorrido necesita el aviso visible: se retira la elección que el
  // beforeEach presupone (los init scripts corren en orden de registro).
  await page.addInitScript(()=>{try{localStorage.removeItem('piezaclave-consent-v1');}catch{}});
  await page.goto(url+'/#real-builder');
  const banner=page.locator('#consent-banner');
  await expect(banner).toBeVisible();
  // Una frase y tres botones: menos de un tercio de la pantalla más pequeña.
  expect((await boxOf(banner)).height).toBeLessThan(page.viewportSize().height/3);
  // Sin elección, el evento del aviso queda en cola: GTM lo descartaría.
  const bannerEvents=()=>page.evaluate(()=>(window.dataLayer||[]).filter(x=>x&&x.event==='consent_banner_shown').length);
  expect(await bannerEvents()).toBe(0);
  await page.locator('[data-consent-configure]').click();
  await expect(page.locator('#consent-config')).toBeVisible();
  await expect(page.locator('[data-consent-configure]')).toHaveAttribute('aria-expanded','true');
  await page.locator('[data-consent-analytics]').check();
  await page.locator('[data-consent-save]').click();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('piezaclave-consent-v1')))).toEqual({analytics:true,ads:false});
  expect(await bannerEvents()).toBe(1);
  expect(await page.evaluate(()=>(window.dataLayer||[]).some(x=>x&&x.event==='consent_choice'&&x.choice==='custom'&&x.consent_analytics===true&&x.consent_ads===false))).toBe(true);
  // Reabrir desde el pie recupera las casillas guardadas.
  await page.locator('[data-consent-reopen]').click();
  await expect(banner).toBeVisible();
  await expect(page.locator('[data-consent-analytics]')).toBeChecked();
  await expect(page.locator('[data-consent-ads]')).not.toBeChecked();
  await page.locator('[data-consent-choice="denied"]').click();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('piezaclave-consent-v1')))).toEqual({analytics:false,ads:false});
});

test('el contador une intervalo y total y se actualiza al navegar o buscar',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const status=page.locator('#real-results');
  await expect(status).toHaveText('1–'+realPageSize+' de '+realProducts.length+' modelos documentados.');
  await expect(status).toHaveAttribute('role','status');
  const suffix=status.locator('.visually-hidden');
  await expect(suffix).toHaveText('documentados.');
  expect((await boxOf(suffix)).height).toBeLessThanOrEqual(1);
  await page.locator('#real-next').press('Enter');
  await expect(status).toHaveText((realPageSize+1)+'–'+(realPageSize*2)+' de '+realProducts.length+' modelos documentados.');
  await page.locator('#real-search').fill('MZ-V9P2T0BW');
  await expect(status).toHaveText('1 modelo documentado.');
  await expect(suffix).toHaveText('documentado.');
  await page.locator('#real-search').fill('no-existe-9y7x2');
  await expect(status).toContainText('No hay modelos que coincidan.');
  await expect(suffix).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Borrar solo la búsqueda',exact:true})).toBeVisible();
});

function filterChoice(group,value){
  return group.locator('input[type="radio"][value="'+value+'"]');
}
async function openPieceJump(page){
  const panel=page.locator('#real-replace-switch');
  if(await panel.getAttribute('open')===null)await panel.locator('summary').press('Enter');
}
async function showAdvancedFilters(catalog){
  await openDetails(catalog.locator('#real-advanced'));
  await openDetails(catalog.locator('#real-technical'));
}
async function openCatalogFromSlot(page,target,mode='enter'){
  const locator=typeof target==='string'?page.locator('#real-slot-'+target):target;
  if(mode==='tap')await locator.tap();
  else if(mode==='click')await locator.click();
  else if(mode==='dispatch')await locator.dispatchEvent('click',{button:0,detail:0});
  else await locator.press('Enter');
  const all=page.locator('#real-quick-search-results .real-quick-all');
  await expect(all).toBeVisible();
  if(mode==='tap')await all.tap();
  else if(mode==='click')await all.click();
  else if(mode==='dispatch')await all.dispatchEvent('click',{button:0,detail:0});
  else await all.press('Enter');
  await expect(page.locator('#real-replace')).toBeVisible();
}

test('las alternativas dejan a la vista las fichas y recuerdan los filtros abiertos en cada pieza',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto(url+'/#catalogo-real');
  const advanced=page.locator('#real-advanced'), toggle=page.locator('#real-advanced-toggle');
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  await expect(advanced).toHaveAttribute('open','');
  await openCatalogFromSlot(page,'gpu');
  await expect(advanced).not.toHaveAttribute('open','');
  await expect(toggle).toHaveText('Filtros avanzados 1 activo');
  await expect(page.locator('#real-parts article').first()).toBeVisible();
  await toggle.press('Enter');
  await openDetails(page.locator('#real-technical'));
  const length=advanced.getByRole('spinbutton',{name:/Longitud máxima de la gráfica/});
  await length.fill('350');
  const switchTo=async type=>{
    await openPieceJump(page);
    await page.locator('#real-replace-target').selectOption(type);
    await page.locator('#real-replace-jump').getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
    await expect(page.locator('#real-search')).toBeFocused();
  };
  await switchTo('ram');
  await expect(advanced).not.toHaveAttribute('open','');
  await switchTo('gpu');
  await expect(advanced).toHaveAttribute('open','');
  await expect(length).toHaveValue('350');
  await expect(page.locator('#real-replace-catalog')).toBeHidden();
  await page.locator('#real-replace-all').press('Enter');
  await expect(advanced).toHaveAttribute('open','');
  await toggle.press('Enter');
  await page.locator('#real-search').fill('RTX 5070');
  await openCatalogFromSlot(page,'ssd');
  await toggle.press('Enter');
  await page.locator('#real-replace-catalog').press('Enter');
  await expect(advanced).not.toHaveAttribute('open','');
  await expect(page.locator('#real-search')).toHaveValue('RTX 5070');
  expect(await models.allTextContents()).toEqual(original);
});

test('los filtros avanzados se pliegan en móvil sin ocultar la búsqueda ni los filtros activos',async ({page,isMobile})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const toggle=catalog.locator('#real-advanced-toggle');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const type=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const brand=catalog.getByRole('combobox',{name:'Marca',exact:true});
  await expect(search).toBeVisible();
  await expect(type).toBeVisible();
  if(isMobile){
    await expect(brand).toBeHidden();
    await expect(catalog.locator('#real-results')).toBeInViewport();
    await toggle.press('Enter');
  }
  await expect(brand).toBeVisible();
  await toggle.press('Tab');
  await expect(brand).toBeFocused();
  await brand.selectOption('Gigabyte');
  await expect(toggle).toHaveText('Filtros avanzados 1 activo');
  await toggle.press('Space');
  await expect(brand).toBeHidden();
  await expect(catalog.locator('#real-parts article').first()).toContainText('Gigabyte');
  await catalog.getByRole('button',{name:'Quitar filtro Marca: Gigabyte'}).press('Enter');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveText('Filtros avanzados');
  await type.selectOption('gpu');
  await expect(catalog.getByRole('spinbutton',{name:/Longitud máxima/})).toBeHidden();
  await toggle.press('Enter');
  await expect(catalog.getByRole('spinbutton',{name:/Longitud máxima/})).toBeHidden();
  await openDetails(catalog.locator('#real-technical'));
  await expect(catalog.getByRole('spinbutton',{name:/Longitud máxima/})).toBeVisible();
  await expect(catalog.locator('#real-gpu-case-limit')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('los filtros de montaje se distinguen de los de catálogo y mantienen las piezas',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const panel=page.locator('#real-advanced');
  const toggle=page.locator('#real-advanced-toggle');
  const original=await page.locator('#real-build-slots .real-slot-model').allTextContents();
  if(await panel.getAttribute('open')===null)await toggle.press('Enter');
  await openDetails(page.locator('#real-technical'));
  const section=panel.locator('.real-advanced-fields');
  const selectable=section.getByRole('checkbox',{name:'Solo piezas que puedes añadir al montaje',exact:true});
  const fit=section.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true});
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await selectable.press('Space');
  await expect(selectable).toBeChecked();
  await filterChoice(fit,'').focus();
  await page.keyboard.press('ArrowRight');
  await expect(filterChoice(fit,'warn')).toBeFocused();
  await expect(toggle).toHaveText('Filtros avanzados 2 activos');
  expect(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.querySelector('.real-check-filter').offsetHeight>=44)).toBe(true);
  await toggle.press('Enter');
  await expect(section).toBeHidden();
  await toggle.press('Enter');
  await expect(selectable).toBeChecked();
  await expect(filterChoice(fit,'warn')).toBeChecked();
  expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(original);
});

test('los filtros avanzados conservan el contador y la selección con texto ampliado',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const panel=page.locator('#real-advanced');
  const toggle=panel.locator('#real-advanced-toggle');
  const count=panel.locator('#real-advanced-count');
  const brand=panel.getByRole('combobox',{name:'Marca',exact:true});
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const original=await page.locator('#real-build-slots .real-slot-model').allTextContents();
  if(await panel.getAttribute('open')===null)await toggle.press('Enter');
  await toggle.press('Tab');
  await expect(brand).toBeFocused();
  await brand.selectOption('Gigabyte');
  await expect(count).toHaveText('1 activo');
  await toggle.press('Space');
  await expect(brand).toBeHidden();
  await expect(count).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  const box=await toggle.boundingBox();
  const badge=await count.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(badge.x+badge.width).toBeLessThan(box.x+box.width);
  await toggle.press('Enter');
  await expect(brand).toHaveValue('Gigabyte');
  expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(original);
});

test('el buscador y los filtros se distinguen sin desbordar con texto ampliado',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const panel=page.locator('.real-discovery');
  const search=panel.getByRole('searchbox',{name:'Buscar por modelo o referencia'});
  const type=panel.getByRole('combobox',{name:'Tipo de pieza'});
  const toggle=panel.locator('#real-advanced-toggle');
  await search.focus();
  await page.keyboard.press('Tab');
  await expect(type).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  await search.fill('RTX 5070');
  await expect(panel.getByRole('status')).toContainText('modelos documentados');
  await expect(panel.locator('#real-filter-chips')).toContainText('RTX 5070');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await panel.evaluate(el=>{
    const [search,type,toggle,count,chip]=['#real-search','#real-category','#real-advanced-toggle','#real-results','.real-filter-chip'].map(sel=>el.querySelector(sel).getBoundingClientRect());
    return search.width>type.width-1&&count.top>=toggle.bottom&&chip.top>=count.bottom&&
      [search,type,toggle,chip].every(rect=>rect.height>=44&&rect.left>=0&&rect.right<=innerWidth)&&
      document.documentElement.scrollWidth<=innerWidth;
  })).toBe(true);
});

test('los filtros activos muestran nombre, valor y contador sin alterar el montaje',async ({page,isMobile})=>{
  await page.goto(url+'/#catalogo-real');
  const panel=page.locator('#real-active-filters');
  const search=page.locator('#real-search');
  const type=page.locator('#real-category');
  const before=await page.locator('#real-build-slots').innerText();
  await expect(panel).toBeHidden();
  await type.selectOption('gpu');
  await search.fill('RTX 5070');
  await expect(panel.locator('#real-active-filters-count')).toHaveText('2');
  const query=panel.getByRole('button',{name:'Quitar filtro Búsqueda: RTX 5070'});
  const category=panel.getByRole('button',{name:/Quitar filtro Tipo:/});
  await expect(query.locator('.real-filter-chip-label')).toHaveText('Búsqueda');
  await expect(query.locator('.real-filter-chip-value')).toHaveText('RTX 5070');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await panel.evaluate(el=>[...el.querySelectorAll('button')].every(button=>
    button.offsetHeight>=44&&button.scrollWidth<=button.clientWidth+1&&button.getBoundingClientRect().right<=innerWidth
  )&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await query.press('Enter');
  await expect(panel.locator('#real-active-filters-count')).toHaveText('1');
  await expect(type).toHaveValue('gpu');
  if(isMobile){
    // En móvil el tipo ya se lee en su desplegable: no se repite debajo.
    await expect(type).toBeFocused();
    await expect(panel).toBeHidden();
    await type.selectOption('');
  }else{
    await expect(category).toBeFocused();
    await category.press('Enter');
  }
  await expect(panel).toBeHidden();
  await expect(type).toBeFocused();
  await expect(page.locator('#real-build-slots')).toHaveText(before,{useInnerText:true});
});

test('el filtro único de compatibilidad deja más espacio a las fichas móviles',async ({page,isMobile})=>{
  test.skip(!isMobile,'Comprobación de espacio en móvil');
  await page.goto(url+'/#real-builder');
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  await openCatalogFromSlot(page,'gpu','tap');
  const panel=page.locator('#real-active-filters');
  const heading=panel.locator('#real-active-filters-label');
  const chip=panel.getByRole('button',{name:'Quitar filtro Compatibilidad: Sin conflictos (con avisos)',exact:true});
  await expect(panel).toHaveAttribute('data-single-compatibility','');
  await expect(heading).toHaveText('Filtros activos 1');
  expect((await boxOf(heading)).height).toBe(1);
  await expect.poll(async()=>(await chip.boundingBox())?.height??0).toBeGreaterThanOrEqual(44);
  await expect(page.locator('#real-compat-filter-status')).toContainText('fichas ocultas');
  await page.locator('#real-search').fill('RTX');
  await expect(panel).not.toHaveAttribute('data-single-compatibility');
  await expect(heading).toHaveText('Filtros activos 2');
  await panel.getByRole('button',{name:'Quitar filtro Búsqueda: RTX',exact:true}).press('Enter');
  await expect(chip).toBeFocused();
  await expect(panel).toHaveAttribute('data-single-compatibility','');
  await chip.press('Enter');
  await expect(panel).toBeHidden();
  await expect(page.locator('#real-advanced-toggle')).toBeFocused();
  await expect.poll(()=>models.allTextContents()).toEqual(before);
});

test('navegar entre piezas o volver al catálogo con un toque no activa el teclado',async ({page,isMobile})=>{
  test.skip(!isMobile,'Comprobación de entrada táctil');
  await page.goto(url+'/#real-builder');
  const search=page.locator('#real-search'), label=page.locator('#real-search-visible-label');
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  await openCatalog(page);
  await search.fill('MZ-V9P2T0BW');
  await expect(page.locator('#real-parts article')).toHaveCount(1);
  await openCatalogFromSlot(page,'gpu','tap');
  await openPieceJump(page);
  const jump=page.locator('#real-replace-jump');
  await jump.getByLabel('Alternativas para otra pieza').selectOption('ram');
  await jump.getByRole('button',{name:'Ver alternativas',exact:true}).tap();
  await expect(page.locator('#real-category')).toHaveValue('ram');
  await expect(label).toBeFocused();
  await expect(search).not.toBeFocused();
  await page.getByRole('button',{name:'Volver a mi búsqueda',exact:true}).tap();
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(page.locator('#real-parts article')).toHaveCount(1);
  await expect(label).toBeFocused();
  await openCatalogFromSlot(page,'ram','tap');
  await page.getByRole('button',{name:'Ver todo el catálogo',exact:true}).tap();
  await expect(search).toHaveValue('');
  await expect(label).toBeFocused();
  await search.tap();
  await expect(search).toBeFocused();
  await expect.poll(()=>models.allTextContents()).toEqual(before);
});

test('las alternativas móviles ganan espacio sin perder contexto ni controles',async ({page,isMobile})=>{
  test.skip(!isMobile,'Comprobación de espacio en móvil');
  await page.goto(url+'/#real-builder');
  const grid=page.locator('#real-parts');
  const badge=grid.locator('.real-card-category').first();
  const model=grid.locator('article h3').first();
  const specs=grid.locator('.real-card-specs').first();
  const cards=grid.locator('article');
  const models=page.locator('#real-build-slots .real-slot-model');
  const selected=await models.allTextContents();
  await openCatalog(page);
  await expect.poll(()=>badge.evaluate(el=>el.offsetWidth)).toBeGreaterThan(1);
  await openCatalogFromSlot(page,'gpu','tap');
  await expect(page.locator('#real-replace-title')).toContainText(/gráfica/i);
  await expect(badge).toHaveText('Tarjeta gráfica');
  expect(await badge.evaluate(el=>el.offsetWidth)).toBe(1);
  await expect(specs).toBeVisible();
  await expect(cards.first()).toHaveAttribute('data-reference',/\S/);
  await expect(model).toBeVisible();
  await expect(cards.first().locator('.real-candidate-badge')).toBeVisible();
  await expect(cards.first().getByRole('button',{name:/Elegir /})).toBeVisible();
  await page.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  expect(await badge.evaluate(el=>el.offsetWidth)).toBeGreaterThan(1);
  await expect.poll(()=>models.allTextContents()).toEqual(selected);
});

test('la ficha separa compatibilidad y elección de las acciones secundarias',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openCatalogFromSlot(page,'gpu');
  await page.locator('#real-search').fill('DUAL-RTX5070-O12G');
  const card=page.locator('#real-parts article').first();
  await expect(card.locator('.real-card-category')).toHaveText('Tarjeta gráfica');
  await expect(card).toHaveAttribute('data-reference','DUAL-RTX5070-O12G');
  await expect(card.locator('h3')).toContainText('ASUS Dual GeForce RTX 5070');
  await expect(card.locator('.real-candidate-badge')).toHaveText('Pieza actual');
  await expect(card.getByRole('button',{name:/Elegida: ASUS Dual GeForce RTX 5070/})).toHaveAttribute('aria-pressed','true');
  // Cerrada, la tarjeta enseña el precio y dos botones; el resto está en «Más opciones».
  await expect(card.locator('.real-card-actions:not(.real-card-more *)').locator('button,a')).toHaveText(['Elegida',/Ver en Amazon/]);
  await expect(card.locator('.real-compare-toggle')).toBeHidden();
  await openDetails(card.locator('.real-card-more'));
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await card.evaluate(el=>{
    const choose=el.querySelector('.real-select').getBoundingClientRect();
    const actions=el.querySelector('.real-card-actions').getBoundingClientRect();
    const compare=el.querySelector('.real-compare-toggle').getBoundingClientRect();
    const badge=el.querySelector('.real-candidate-badge').getBoundingClientRect();
    const detail=el.querySelector('.real-card-specs').getBoundingClientRect();
    return Math.abs(choose.width-actions.width)<1&&choose.bottom<=compare.top&&badge.bottom<=detail.top&&
      document.documentElement.scrollWidth<=innerWidth&&
      [...el.querySelectorAll('button,a')].filter(c=>c.checkVisibility()).every(c=>c.offsetHeight>=44&&c.scrollWidth<=c.clientWidth+1);
  })).toBe(true);
  const choose=card.locator('.real-select'), compare=card.locator('.real-compare-toggle');
  const pricing=card.locator('.real-price-action'), source=card.locator('.real-card-evidence a');
  const actions=await card.locator('.real-card-actions').first().boundingBox();
  const status=card.locator('.real-price-state');
  await expect(status).not.toHaveText('');
  const state=await status.boundingBox();
  expect(state.y+state.height).toBeLessThanOrEqual(actions.y);
  await choose.focus();
  for(const control of [card.locator('.real-amazon-action'),card.locator('.real-card-more > summary'),compare,pricing,source]){
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }
});

test('las fichas juntan las acciones secundarias solo cuando caben en móvil',anchoPropio,async ({page})=>{
  for(const width of [320,390]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    const before=await page.locator('#real-build-slots .real-slot-model').allTextContents();
    await openCatalogFromSlot(page,'gpu');
    await page.locator('#real-search').fill('DUAL-RTX5070-O12G');
    const card=page.locator('#real-parts article').first();
    const compare=await cardAction(card,{name:/Comparar ficha/});
    const price=card.getByRole('button',{name:/Comparar precios/});
    await expect(card.locator('.real-candidate-badge')).toHaveText('Pieza actual');
    // Se mide cuando la búsqueda ya ha filtrado y la tipografía está cargada: antes
    // la tarjeta podía medirse con la lista anterior o con la fuente de reserva.
    await expect(page.locator('#real-results')).toContainText('2 modelos');
    await page.evaluate(()=>document.fonts.ready);
    await expect.poll(()=>card.evaluate(el=>{
      const a=el.querySelector('.real-compare-toggle');
      const b=el.querySelector('.real-price-action');
      const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
      return {sideBySide: x.right<y.left&&Math.abs(x.top-y.top)<1,
        fits:[a,b].every(e=>e.offsetWidth>=44&&e.offsetHeight>=44&&
          e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1),
        overflow:document.documentElement.scrollWidth>innerWidth};
    // Desde v3.46 la etiqueta corta «Comparar» deja que ambas acciones quepan en una fila incluso a 320 px.
    })).toEqual({sideBySide:true,fits:true,overflow:false});
    await card.locator('.real-card-more > summary').focus();
    await page.keyboard.press('Tab');
    await expect(compare).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(price).toBeFocused();
    await price.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(price).toBeFocused();
    expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(before);
  }
});

test('en ordenador el total y las acciones del montaje quedan en la misma fila cuando caben',anchoPropio,async ({page})=>{
  for(const [width,large] of [[1440,false],[1440,true],[390,false]]){
    await page.setViewportSize({width,height:900});
    await page.goto(url+'/#real-builder');
    if(large)await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const price=page.locator('#real-build-price');
    const save=page.locator('#real-saved-jump');
    const exportLink=page.locator('#real-output-jump');
    const parts=page.locator('#real-build-slots .real-slot-model');
    await expect(parts).toHaveCount(8);
    const before=await parts.allTextContents();
    await expect(price).toContainText(/Total no disponible|Total: /);
    const positions=await page.locator('.real-builder-footer').evaluate(el=>{
      const [price,save,exp]=['#real-build-price','#real-saved-jump','#real-output-jump'].map(s=>el.querySelector(s).getBoundingClientRect());
      return {oneRow:price.right<save.left&&save.right<exp.left&&Math.abs(save.top-exp.top)<1&&
        price.top<save.bottom&&price.bottom>save.top, fits:[save,exp].every(b=>b.height>=44&&b.left>=0&&b.right<=innerWidth),
        overflow:document.documentElement.scrollWidth>innerWidth};
    });
    expect(positions).toEqual({oneRow:width===1440&&!large,fits:true,overflow:false});
    await save.focus();
    await page.keyboard.press('Tab');
    await expect(exportLink).toBeFocused();
    expect(await parts.allTextContents()).toEqual(before);
  }
});

test('el catálogo ocupa todo el ancho y la revisión se abre en una ventana que devuelve al buscador',anchoPropio,async ({page})=>{
  // Diseño C (v3.46): la revisión ya no comparte columna con el catálogo; se abre
  // como ventana modal desde la barra de accesos y al cerrarla se vuelve al mismo punto.
  await page.setViewportSize({width:768,height:900});
  await page.goto(url+'/#catalogo-real');
  const layout=page.locator('.real-layout');
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  const columns=()=>layout.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat));
  for(const width of [768,1024,1440]){
    await page.setViewportSize({width,height:900});
    await expect.poll(async ()=>(await columns()).length).toBe(1);
  }
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await expect.poll(async ()=>(await columns()).length).toBe(1);
  const dock=page.getByRole('navigation',{name:'Accesos del catálogo real'});
  const search=page.locator('#real-search');
  await search.fill('RTX 5070');
  const review=dock.getByRole('link',{name:'Revisar el montaje',exact:true});
  await review.press('Enter');
  await expect(page.locator('.cart.real-build')).toHaveAttribute('data-dc-tab','compat');
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  await expect(page.locator('#real-checks')).toBeInViewport();
  await expect(modalClose(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(modalBackdrop(page)).toBeHidden();
  await expect(review).toBeFocused();
  await expect(search).toHaveValue('RTX 5070');
  expect(await models.allTextContents()).toEqual(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>innerWidth));
});

test('el acceso al montaje sigue disponible al explorar y conserva búsqueda y selección',async ({page,isMobile})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const dock=catalog.getByRole('navigation',{name:'Accesos del catálogo real'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('RTX 5070');
  await expect(catalog.locator('#real-results')).toContainText('modelos documentados');
  // La barra de accesos queda encima del catálogo, sin desbordar, y acompaña al bajar.
  await expect(dock).toBeVisible();
  await expect(dock.locator('#real-dock-state')).toHaveText(await catalog.locator('#real-builder-health').innerText());
  expect(await dock.evaluate(el=>getComputedStyle(el).position)).toBe('sticky');
  const geometry=await dock.evaluate(el=>({width:el.scrollWidth,client:el.clientWidth}));
  expect(geometry.width).toBeLessThanOrEqual(geometry.client+1);
  if(isMobile){
    const compact=await dock.evaluate(el=>({
      taps:[...el.querySelectorAll('a')].every(a=>a.offsetWidth>=44&&a.offsetHeight>=44)
    }));
    expect(compact).toMatchObject({taps:true});
  }
  await catalog.locator('#real-parts article').last().scrollIntoViewIfNeeded();
  await expect(dock).toBeInViewport();
  await dock.getByRole('link',{name:'Revisar el montaje',exact:true}).click();
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  await expect(page.locator('#real-checks')).toBeInViewport();
  await closeModal(page);
  await expect(search).toHaveValue('RTX 5070');
  await openPresets(page);
  await expect(presetButton(page,'Gaming 1440p · AM5')).toHaveAttribute('aria-pressed','true');
});
test('la barra del montaje conserva sus dos accesos sin tapar la revisión con letra grande',async ({page,isMobile})=>{
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await openCatalogFromSlot(page,'gpu');
  const dock=page.getByRole('navigation',{name:'Accesos del catálogo real'});
  const backward=dock.getByRole('link',{name:'Volver a mi pieza',exact:true});
  const review=dock.getByRole('link',{name:'Revisar el montaje',exact:true});
  await expect(backward).toHaveAttribute('href','#real-slot-gpu');
  await expect(backward.locator(isMobile?'.real-dock-short':'.real-dock-label')).toBeVisible();
  expect(await dock.evaluate(el=>({height:el.offsetHeight,links:[...el.querySelectorAll('a')].every(a=>a.offsetHeight>=44&&a.scrollWidth<=a.clientWidth+1),fits:el.scrollWidth<=el.clientWidth+1}))).toMatchObject({height:expect.any(Number),links:true,fits:true});
  if(isMobile){
    expect((await boxOf(dock)).height).toBeLessThanOrEqual(125);
    expect(await dock.evaluate(el=>getComputedStyle(el).flexDirection)).toBe('column');
  }
  await review.press('Enter');
  // La revisión se abre en ventana modal: el foco pasa a «Cerrar» y la ventana tapa la barra.
  await expect(modalClose(page)).toBeFocused();
  await expect(page.locator('#real-checks')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(review).toBeFocused();
});

test('la portada prioriza montar el PC sin simulador',async ({page,isMobile})=>{
  await page.goto(url);
  const headerSearch=page.getByRole('search',{name:'Buscador de componentes'});
  const builder=page.getByRole('heading',{name:'Monta tu PC',level:1});
  await expect(builder).toBeVisible();
  await expect(headerSearch.getByRole('searchbox')).toBeVisible();
  await expect(page.locator('.hero, .top-nav')).toHaveCount(0);
  expect((await boxOf(builder)).y).toBeLessThan(isMobile?240:190);
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await expect(page.locator('#demo-precios, #premontados, .mobile-cart')).toHaveCount(0);
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  await expect(slots.locator('.real-slot')).toHaveCount(8);
  await expect(slots.getByRole('button',{name:/2\.ª unidad/})).toHaveCount(1);
  await expect(slots.locator('.real-slot svg[aria-hidden="true"]')).toHaveCount(8);
  const grid=await slots.evaluate(el=>{
    const cards=[...el.querySelectorAll('.real-slot')];
    return {columns:cards.filter(card=>card.offsetTop===cards[0].offsetTop).length,
      fits:cards.every(card=>card.scrollWidth<=card.clientWidth&&card.scrollHeight<=card.clientHeight),
      tapTargets:cards.every(card=>card.offsetHeight>=44),
      categoryLabelsFit:cards.every(card=>{
        const text=card.querySelector('.real-slot-top span');
        const range=document.createRange();
        range.selectNodeContents(text);
        return range.getClientRects().length===1;
      })};
  });
  expect(grid).toEqual({columns:isMobile?2:4,fits:true,tapTargets:true,categoryLabelsFit:true});
  const gpu=slots.getByRole('button',{name:/Cambiar Tarjeta gráfica/});
  await expect(gpu).toContainText('RTX 5070');
  await expect(gpu.getByText('Cambiar',{exact:true})).toBeVisible();
  await gpu.press('Enter');
  await expect(gpu).toHaveAttribute('aria-current','true');
  await expect(page.locator('#real-quick-filter-chip')).toBeVisible();
  await expect(page.locator('#real-quick-filter-label')).toHaveText('Tarjeta gráfica');
  await expect(page.locator('#real-quick-search-input')).toBeFocused();
  await page.locator('#real-quick-search-results .real-quick-all').press('Enter');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await expect(search).toBeFocused();
  await expect(catalog.locator('#real-replace-title')).toHaveText('Cambiar pieza: Tarjeta gráfica');
  await expect(catalog.locator('#real-compatible')).toHaveValue('warn');
  await expect(gpu).toContainText('RTX 5070');
  await openPresets(page);
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await expect(gpu).toContainText('RTX 5060');
  await closeModal(page);
  await catalog.getByRole('button',{name:'Ver todo el catálogo',exact:true}).click();
  await expect(catalog.locator('#real-coverage')).toHaveText(realProducts.length+' fichas documentadas · '+realBrands.length+' marcas');
  await catalog.getByRole('link',{name:'Revisar el montaje'}).first().click();
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
});
test('al abrir un cambio deja la pieza actual y el buscador fuera de la barra fija',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const search=page.locator('#real-search');
  const slot=page.locator('#real-slot-gpu');
  const current=page.locator('#real-replace-current');
  async function fit(){
    return search.evaluate(field=>{
      const dock=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
      const input=field.getBoundingClientRect();
      const label=field.labels[0].getBoundingClientRect();
      const panel=document.querySelector('#real-replace').getBoundingClientRect();
      const title=document.querySelector('#real-replace-title').getBoundingClientRect();
      const together=input.bottom-panel.top<=innerHeight-dock.height-(parseFloat(getComputedStyle(document.querySelector('.real-entry-links')).top)||0)-16;
      return label.top>=dock.bottom&&input.bottom<=innerHeight&&(!together||title.top>=dock.bottom);
    });
  }
  await openCatalogFromSlot(page,slot);
  await expect(search).toBeFocused();
  await expect(search).toHaveAccessibleDescription(/Cambiar pieza: Tarjeta gráfica.*RTX 5070/);
  await expect(current).toBeInViewport();
  await expect.poll(fit).toBe(true);
  await search.fill('RTX 5070');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await openCatalogFromSlot(page,slot);
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('RTX 5070');
  await expect.poll(fit).toBe(true);
  await page.locator('#real-replace-all').press('Enter');
  await expect(search).not.toHaveAttribute('aria-describedby',/real-replace/);
});

for(const [width,scale,empty] of [[1440,100,false],[390,100,false],[320,200,true]]){
  test(`Ver resultados conserva los filtros a ${width}px y ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:780});
    const base=page.locator('#real-build-slots .real-slot-model');
    await page.goto(url+'/#catalogo-real');
    if(scale===200)await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const selected=await base.allTextContents();
    const category=page.locator('#real-category'), search=page.locator('#real-search');
    await category.selectOption('gpu');
    const text=empty?'sin coincidencias qqqq':'RTX 5070';
    await search.fill(text);
    const filters=page.locator('#real-advanced'), toggle=page.locator('#real-advanced-toggle');
    if(!await filters.evaluate(el=>el.open))await toggle.press('Enter');
    const order=page.locator('#real-order');
    await order.selectOption('name');
    const done=page.getByRole('button',{name:/^Ver resultados/});
    await expect(done).toBeVisible();
    expect((await boxOf(done)).height).toBeGreaterThanOrEqual(44);
    await done.press('Enter');
    const results=page.locator('#real-results');
    await expect(results).toBeFocused();
    await expect(results).toBeInViewport();
    await expect(filters).toHaveJSProperty('open',false);
    await expect(search).toHaveValue(text);
    await expect(category).toHaveValue('gpu');
    await expect(order).toHaveValue('name');
    expect(await base.allTextContents()).toEqual(selected);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>document.documentElement.clientWidth));
    if(empty)await expect(results).toContainText(/No hay modelos que coincidan/i);
  });
}

for(const [width,scale] of [[1440,100],[320,200]]){
  test(`el recuento y la limpieza técnica conservan los otros filtros a ${width}px y ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:780});
    await page.goto(url+'/#catalogo-real');
    if(scale===200)await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const chosen=await slots.allTextContents();
    const category=page.locator('#real-category'), brand=page.locator('#real-brand'), era=page.locator('#real-era');
    const search=page.locator('#real-search'), panel=page.locator('#real-advanced'), toggle=page.locator('#real-advanced-toggle');
    await category.selectOption('gpu');
    await search.fill('RTX 5070');
    if(!await panel.evaluate(el=>el.open))await toggle.press('Enter');
    await brand.selectOption('ASUS');
    await openDetails(page.locator('#real-technical'));
    await era.selectOption('2023-2026');
    await page.getByRole('radio',{name:'Sin conflictos',exact:true}).check();
    const order=page.locator('#real-order');
    await order.selectOption('name');
    const done=page.getByRole('button',{name:/^Ver resultados/});
    const clear=page.getByRole('button',{name:'Quitar filtros técnicos',exact:true});
    await expect(clear).toBeHidden();
    await expect(done).not.toHaveAccessibleName('Ver resultados (0 modelos)');
    await page.locator('#real-gpu-length').fill('1');
    await expect(done).toHaveAccessibleName('Ver resultados (0 modelos)');
    await expect(clear).toBeVisible();
    await clear.press('Enter');
    await expect(clear).toBeHidden();
    await expect(done).toBeFocused();
    await expect(done).not.toHaveAccessibleName('Ver resultados (0 modelos)');
    await expect(category).toHaveValue('gpu');
    await expect(search).toHaveValue('RTX 5070');
    await expect(brand).toHaveValue('ASUS');
    await expect(era).toHaveValue('2023-2026');
    await expect(order).toHaveValue('name');
    await expect(page.getByRole('radio',{name:'Sin conflictos',exact:true})).toBeChecked();
    expect(await slots.allTextContents()).toEqual(chosen);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>document.documentElement.clientWidth));
  });
}

for(const [width,scale] of [[1440,100],[320,200]]){
  test(`recuperar resultados quita solo un filtro técnico y anuncia el recuento a ${width}px y ${scale}%`,anchoPropio,async ({page,isMobile})=>{
    await page.setViewportSize({width,height:780});
    await page.goto(url+'/#catalogo-real');
    if(scale===200)await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const chosen=await slots.allTextContents();
    const category=page.locator('#real-category'), brand=page.locator('#real-brand'), era=page.locator('#real-era');
    const search=page.locator('#real-search'), panel=page.locator('#real-advanced'), toggle=page.locator('#real-advanced-toggle');
    await category.selectOption('gpu');
    await search.fill('RTX 5070');
    if(!await panel.evaluate(el=>el.open))await toggle.press('Enter');
    await brand.selectOption('ASUS');
    await openDetails(page.locator('#real-technical'));
    await era.selectOption('2023-2026');
    const compatible=page.getByRole('radio',{name:'Sin conflictos',exact:true});
    await compatible.check();
    const done=page.getByRole('button',{name:/^Ver resultados/});
    const expected=Number((await done.getAttribute('aria-label')).match(/\d+/)[0]);
    expect(expected).toBeGreaterThan(0);
    const length=page.locator('#real-gpu-length');
    await length.fill('1');
    await done.press('Enter');
    const results=page.locator('#real-results');
    await expect(results).toHaveText(/No hay modelos con estos filtros/);
    const recover=page.getByRole('button',{name:`Quitar longitud máxima · ${expected} ${expected===1?'modelo':'modelos'}`,exact:true});
    await expect(recover).toBeVisible();
    expect((await boxOf(recover)).height).toBeGreaterThanOrEqual(44);
    if(isMobile)await recover.tap();else await recover.press('Enter');
    await expect(results).toBeFocused();
    await expect(results).toContainText(new RegExp(`${expected} modelos?`));
    await expect(recover).toBeHidden();
    await expect(panel).toHaveJSProperty('open',false);
    await expect(length).toHaveValue('');
    await expect(category).toHaveValue('gpu');
    await expect(brand).toHaveValue('ASUS');
    await expect(era).toHaveValue('2023-2026');
    await expect(search).toHaveValue('RTX 5070');
    await expect(page.locator('#real-compatible')).toHaveValue('warn');
    expect(await slots.allTextContents()).toEqual(chosen);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>document.documentElement.clientWidth));
  });
}

for(const [width,scale,compact] of [[1440,100,true],[1440,200,true],[760,200,false],[390,100,false],[320,200,false]]){
  test(`buscador, tipo y filtros aprovechan el ancho a ${width}px y ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto(url+'/#catalogo-real');
    if(scale===200) await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const original=await slots.allTextContents();
    const search=page.locator('#real-search');
    const category=page.locator('#real-category');
    const filters=page.locator('#real-advanced');
    const toggle=page.locator('#real-advanced-toggle');
    await expect(search).toBeVisible();
    if(await filters.evaluate(el=>el.open)) await toggle.press('Enter');
    const bounds=()=>filters.evaluate(el=>{
      const area=el.parentElement.getBoundingClientRect();
      const search=el.parentElement.querySelector('#real-search').getBoundingClientRect();
      const type=el.parentElement.querySelector('#real-category').getBoundingClientRect();
      const control=el.getBoundingClientRect();
      return {sameRow:Math.max(search.top,type.top,control.top)<Math.min(search.bottom,type.bottom,control.bottom),
        noOverlap:search.right<=type.left||search.bottom<=type.top,
        minHeight:[search,type,control].every(r=>r.height>=44),
        contained:control.right<=area.right+1&&document.documentElement.scrollWidth<=document.documentElement.clientWidth,
        full:Math.abs(control.width-area.width)<1};
    });
    await expect.poll(bounds).toMatchObject({sameRow:compact,noOverlap:true,minHeight:true,contained:true});
    await category.selectOption('gpu');
    await search.fill('RTX 5070');
    if(await filters.evaluate(el=>el.open)) await toggle.press('Enter');
    await toggle.press('Enter');
    await expect(filters).toHaveJSProperty('open',true);
    await expect.poll(bounds).toMatchObject({full:true,contained:true});
    await toggle.press('Enter');
    await expect(search).toHaveValue('RTX 5070');
    await expect(category).toHaveValue('gpu');
    expect(await slots.allTextContents()).toEqual(original);
  });
}

test('el selector de otra pieza se distingue de los filtros con letra ampliada',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto(url+'/#real-builder');
  await openCatalogFromSlot(page,'gpu');
  const search=page.locator('#real-search');
  const panel=page.locator('#real-replace-switch');
  const toggle=panel.locator('summary');
  const picker=panel.getByRole('combobox',{name:'Alternativas para otra pieza',exact:true});
  await expect(picker).toHaveCount(0);
  await expect(toggle).toHaveText('Otra pieza');
  await expect(toggle).toHaveAccessibleName('Alternativas para otra pieza');
  const filters=page.locator('#real-advanced-toggle');
  await expect(filters).toHaveAccessibleName('Filtros avanzados 1 activo');
  const hiddenLabel=filters.locator('.visually-hidden');
  await expect(hiddenLabel).toHaveText('avanzados');
  expect((await boxOf(hiddenLabel)).height).toBeLessThanOrEqual(1);
  await search.press('Tab');
  await expect(toggle).toBeFocused();
  await toggle.press('Enter');
  await expect(picker).toHaveAccessibleDescription('Tu montaje no cambia y puedes retomar la búsqueda anterior.');
  await expect(panel.locator('#real-replace-jump-hint')).toHaveClass('visually-hidden');
  await expect(page.getByText('Solo cambia esta pieza.',{exact:true})).toHaveCount(0);
  await search.fill('RTX 5070');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await panel.evaluate(el=>{
    const help=el.querySelector('.real-replace-jump-head').getBoundingClientRect();
    const [picker,go]=[...el.querySelectorAll('select,button')].map(e=>e.getBoundingClientRect());
    return help.bottom<=picker.top&&picker.bottom<=go.top&&Math.abs(picker.width-go.width)<1&&
      picker.height>=44&&go.height>=44&&go.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;
  })).toBe(true);
  await toggle.press('Tab');
  await expect(picker).toBeFocused();
  await picker.selectOption('ram');
  await panel.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
  await expect(search).toBeFocused();
  await expect(page.locator('#real-replace-title')).toContainText('RAM');
});

test('muestra un solo selector de pieza y recupera el filtro al salir de alternativas',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const filter=page.getByRole('combobox',{name:'Tipo de pieza',exact:true});
  const target=page.getByRole('combobox',{name:'Alternativas para otra pieza',exact:true});
  const search=page.locator('#real-search');
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  await expect(filter).toBeVisible();
  await expect(target).toHaveCount(0);
  await openCatalogFromSlot(page,'gpu');
  await expect(filter).toHaveCount(0);
  await expect(target).toHaveCount(0);
  await openPieceJump(page);
  await expect(target).toBeVisible();
  expect((await boxOf(target)).height).toBeGreaterThanOrEqual(44);
  expect((await boxOf(page.getByRole('button',{name:'Ver alternativas',exact:true}))).height).toBeGreaterThanOrEqual(44);
  await search.fill('RTX 5070');
  const toggle=page.locator('#real-replace-switch-toggle');
  await search.press('Tab');
  await expect(toggle).toBeFocused();
  await toggle.press('Tab');
  await expect(target).toBeFocused();
  await target.selectOption('ram');
  await page.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
  await expect(search).toBeFocused();
  await expect(filter).toHaveCount(0);
  await expect(page.locator('#real-replace-title')).toContainText('RAM');
  await openPieceJump(page);
  await target.selectOption('gpu');
  await page.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
  await expect(search).toHaveValue('RTX 5070');
  await page.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  await expect(target).toHaveCount(0);
  await expect(filter).toBeVisible();
  await expect(search).toBeFocused();
  await filter.selectOption('ssd');
  await expect(page.locator('#real-replace')).toBeHidden();
  expect(await models.allTextContents()).toEqual(original);
});

test('vuelve a la búsqueda y página del catálogo tras explorar alternativas',async ({page},testInfo)=>{
  if(testInfo.project.name==='movil-estrecho')await page.setViewportSize({width:320,height:590});
  await page.goto(url+'/#catalogo-real');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=page.locator('#real-search'), category=page.locator('#real-category'), brand=page.locator('#real-brand'), order=page.locator('#real-order');
  const models=page.locator('#real-build-slots .real-slot-model');
  await expect(models).toHaveCount(8);
  const original=await models.allTextContents();
  await category.selectOption('cpu');
  await search.fill('Intel Core');
  await showAdvancedFilters(catalog);
  await brand.selectOption('Intel');
  await order.selectOption('newest');
  await page.locator('#real-paging [data-page-step="1"]').press('Enter');
  const pageLabel=page.locator('#real-page-label');
  await expect(pageLabel).toContainText('Página 2');
  const firstModel=await page.locator('#real-parts h3').first().textContent();
  await openCatalogFromSlot(page,'gpu');
  await expect(search).toHaveValue('');
  await search.fill('RTX 5070');
  await openPieceJump(page);
  await page.locator('#real-replace-target').selectOption('ram');
  await page.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
  const back=page.getByRole('button',{name:'Volver a mi búsqueda',exact:true});
  await expect(back).toBeVisible();
  await back.press('Enter');
  await expect(page.locator('#real-replace')).toBeHidden();
  await expect(search).toHaveValue('Intel Core');
  await expect(category).toHaveValue('cpu');
  await expect(brand).toHaveValue('Intel');
  await expect(order).toHaveValue('newest');
  await expect(pageLabel).toContainText('Página 2');
  await expect(pageLabel).toBeFocused();
  await expect(pageLabel).toBeInViewport();
  await expect(page.locator('#real-parts h3').first()).toHaveText(firstModel);
  expect(await models.allTextContents()).toEqual(original);
  await openCatalogFromSlot(page,'gpu');
  await expect(back).toBeVisible();
  await page.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  await expect(search).toHaveValue('');
  await expect(category).toHaveValue('');
  await openCatalogFromSlot(page,'gpu');
  await expect(back).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('salta a alternativas de otra pieza sin cambiar el montaje antes de elegirla',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const panel=page.locator('#real-replace');
  const jump=page.locator('#real-replace-jump');
  const target=jump.getByLabel('Alternativas para otra pieza');
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  await openCatalogFromSlot(page,'gpu');
  await page.locator('#real-search').fill('RTX 5070');
  await openPieceJump(page);
  await target.selectOption('ram');
  await expect(page.locator('#real-category')).toHaveValue('gpu');
  await jump.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
  await expect(page.locator('#real-category')).toHaveValue('ram');
  await expect(page.locator('#real-search')).toHaveValue('');
  await expect(page.locator('#real-search')).toBeFocused();
  await expect(panel.locator('#real-replace-current')).toHaveText(before[3]);
  await expect(panel.getByRole('link',{name:'Volver a mi PC'})).toHaveAttribute('href','#real-slot-ram');
  await expect(page.locator('#real-replace-switch')).not.toHaveAttribute('open','');
  await openPieceJump(page);
  await expect(target).toHaveValue('');
  expect(await models.allTextContents()).toEqual(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
});

test('recupera búsquedas y filtros independientes sin cambiar el montaje al volver a una pieza',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const search=page.locator('#real-search'), category=page.locator('#real-category');
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  const jump=page.locator('#real-replace-jump');
  async function switchTo(type){
    await openPieceJump(page);
    await jump.getByLabel('Alternativas para otra pieza').selectOption(type);
    await jump.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
    await expect(search).toBeFocused();
    await expect(category).toHaveValue(type);
  }
  await openCatalogFromSlot(page,'ssd');
  await search.fill('Samsung');
  const advanced=page.locator('#real-advanced');
  await showAdvancedFilters(page);
  const ssdCapacity=page.locator('#real-storage-capacity-filter'), brand=page.locator('#real-brand');
  await filterChoice(ssdCapacity,'2000').check();
  await brand.selectOption('Samsung');
  await switchTo('ram');
  await expect(search).toHaveValue('');
  await expect(brand).toHaveValue('');
  await expect(ssdCapacity).toBeHidden();
  await search.fill('Kingston');
  await showAdvancedFilters(page);
  await brand.selectOption('Kingston');
  const ramCapacity=page.locator('#real-ram-capacity-filter');
  await filterChoice(ramCapacity,'32').check();

  await switchTo('ssd');
  await expect(search).toHaveValue('Samsung');
  await expect(filterChoice(ssdCapacity,'2000')).toBeChecked();
  await expect(brand).toHaveValue('Samsung');
  await expect(page.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/})).toBeVisible();
  await expect(page.getByRole('button',{name:/Elegir Samsung 990 PRO 1 TB/})).toHaveCount(0);
  await switchTo('ram');
  await expect(search).toHaveValue('Kingston');
  await expect(brand).toHaveValue('Kingston');
  await expect(filterChoice(ramCapacity,'32')).toBeChecked();
  await expect(advanced).toHaveAttribute('open','');
  expect(await models.allTextContents()).toEqual(before);

  await page.locator('#real-replace-all').press('Enter');
  await openCatalogFromSlot(page,'ssd');
  await expect(search).toHaveValue('');
  await expect(filterChoice(ssdCapacity,'')).toBeChecked();
  await expect(brand).toHaveValue('');
});

test('restablece filtros de esta pieza sin salir del montaje ni perder deshacer',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const search=page.locator('#real-search'), category=page.locator('#real-category');
  const panel=page.locator('#real-replace');
  const clear=page.getByRole('button',{name:'Restablecer filtros de esta pieza',exact:true});
  const jump=page.locator('#real-replace-jump');
  const models=page.locator('#real-build-slots .real-slot-model');
  const initial=await models.allTextContents();
  async function switchTo(type){
    await openPieceJump(page);
    await jump.getByLabel('Alternativas para otra pieza').selectOption(type);
    await jump.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
  }
  await openCatalogFromSlot(page,'ssd');
  await expect(clear).toBeHidden();
  await search.fill('MZ-V9P2T0BW');
  await page.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).press('Enter');
  const afterSwap=await models.allTextContents();
  await switchTo('ram');
  await showAdvancedFilters(page);
  await search.fill('modelo-sin-coincidencias-xyz');
  await filterChoice(page.locator('#real-ram-capacity-filter'),'32').check();
  await filterChoice(page.locator('#real-compatibility-filter'),'strict').check();
  await expect(page.locator('#real-parts article')).toHaveCount(0);
  await clear.press('Enter');

  await expect(category).toHaveValue('ram');
  await expect(panel).toBeVisible();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(filterChoice(page.locator('#real-ram-capacity-filter'),'')).toBeChecked();
  await expect(page.locator('#real-compatible')).toHaveValue('warn');
  await expect(page.locator('#real-parts article').first()).toBeVisible();
  await expect(clear).toBeHidden();
  expect(await models.allTextContents()).toEqual(afterSwap);

  await switchTo('ssd');
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await switchTo('ram');
  await expect(search).toHaveValue('');
  await panel.getByRole('button',{name:'Deshacer cambio',exact:true}).press('Enter');
  expect(await models.allTextContents()).toEqual(initial);
  await panel.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  await expect(category).toHaveValue('');
  await expect(panel).toBeHidden();
});

test('deshace la última sustitución al explorar otra categoría sin borrar su búsqueda',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const panel=page.locator('#real-replace'), search=page.locator('#real-search');
  const ssd=page.locator('#real-slot-ssd'), ram=page.locator('#real-slot-ram');
  const installedRam=await ram.locator('.real-slot-model').innerText();
  await openCatalogFromSlot(page,ssd);
  await search.fill('MZ-V9P2T0BW');
  await page.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).click();
  await expect(ssd).toContainText('Samsung 990 PRO 2 TB');
  const jump=page.locator('#real-replace-jump');
  await openPieceJump(page);
  await jump.getByLabel('Alternativas para otra pieza').selectOption('ram');
  await jump.getByRole('button',{name:'Ver alternativas',exact:true}).press('Enter');
  await search.fill('Kingston');
  const undo=panel.getByRole('button',{name:'Deshacer cambio',exact:true});
  await expect(undo).toHaveAccessibleDescription(/Almacenamiento.*Samsung 990 PRO 2 TB/);
  await undo.press('Enter');
  await expect(ssd).toContainText('Samsung 990 PRO 1 TB');
  await expect(ram.locator('.real-slot-model')).toHaveText(installedRam);
  await expect(search).toHaveValue('Kingston');
  await expect(search).toBeFocused();
  await expect(page.locator('#real-category')).toHaveValue('ram');
  await expect(panel.getByRole('status')).toContainText('Recuperada: Samsung 990 PRO 1 TB');
  await expect(undo).toBeHidden();
});

test('la cabecera de montaje deja espacio para las piezas y mantiene visibles los avisos',async ({page,isMobile})=>{
  await page.goto(url+'/#real-builder');
  const health=page.locator('#real-builder-health');
  const review=page.getByRole('link',{name:'Revisar montaje',exact:true});
  await expect(health).toHaveText('Todo encaja');
  async function checkLayout(){
    // Las dos a la vez: la página puede desplazarse entre una medida y otra.
    const [a,b]=await review.evaluate(link=>[document.querySelector('.real-builder-health-copy'),link].map(el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      return {x,y,width,height};
    }));
    // Diseño C usa una píldora compacta en escritorio: se exige el mínimo WCAG 2.5.8
    // (24 px) con ratón y 44 px en pantallas táctiles.
    const target=isMobile?44:24;
    expect(b.height).toBeGreaterThanOrEqual(target);
    expect(b.width).toBeGreaterThanOrEqual(target);
    await expect(review).toHaveText('Revisar');
    if(isMobile){
      expect(a.x+a.width).toBeLessThanOrEqual(b.x);
      expect(a.width).toBeGreaterThan(b.width);
      expect(Math.abs(a.y+a.height/2-b.y-b.height/2)).toBeLessThan(2);
    }
  }
  await checkLayout();
  const slots=page.getByRole('list',{name:'Piezas de mi PC'});
  const bottom=slots.getByRole('button',{name:/Cambiar Refrigeración/});
  // En móvil el diseño C apila portada y montaje: la última pieza queda bajo el pliegue.
  if(!isMobile)await expect(bottom).toBeInViewport();
  await openPresets(page);
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await closeModal(page);
  await expect(health).toHaveAttribute('data-level','ok');
  await expect(health).toHaveText('Todo encaja');
  await checkLayout();
  await openCatalog(page);
  const search=page.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill(pendingGpu.query);
  await page.getByRole('button',{name:pendingGpu.choose}).click();
  await expect(health).toHaveAttribute('data-level','pending');
  await checkLayout();
  await search.fill('100-100000927BOX');
  await page.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).click();
  await expect(health).toHaveAttribute('data-level','issue');
  await checkLayout();
  await review.press('Enter');
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
});
test('los campos no bajan de 16px en pantallas táctiles para que iOS no amplíe la página',async ({page,isMobile})=>{
  test.skip(!isMobile,'Comprobación de entrada táctil');
  const small=()=>page.evaluate(()=>[...document.querySelectorAll('input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden]),select,textarea')]
    .filter(field=>parseFloat(getComputedStyle(field).fontSize)<16).map(field=>field.id||field.name||field.className));
  await page.goto(url+'/');
  expect(await page.locator('#real-quick-search-input').count()).toBe(1);
  expect(await small()).toEqual([]);
});

test('el toque abre dos fichas sin enfocar un campo de texto',async ({page,isMobile})=>{
  test.skip(!isMobile,'Comprobación de entrada táctil');
  await page.goto(url+'/#real-builder');
  const gpu=page.locator('#real-slot-gpu');
  const search=page.getByRole('searchbox',{name:/Buscar por modelo/});
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  await openCatalogFromSlot(page,gpu,'tap');
  await expect(page.locator('#real-search-visible-label')).toBeFocused();
  await expect(search).not.toBeFocused();
  const cards=page.locator('#real-parts .real-card');
  await expect(cards.first()).toBeInViewport();
  // En móvil el diseño C apila las fichas en una columna a todo el ancho.
  await expect.poll(async()=>{
    const a=await cards.nth(0).boundingBox(), b=await cards.nth(1).boundingBox();
    return Boolean(a&&b)&&b.y>=a.y+a.height-1&&a.width>page.viewportSize().width*0.8;
  }).toBe(true);
  await search.tap();
  await expect(search).toBeFocused();
  await expect.poll(()=>models.allTextContents()).toEqual(before);
  await page.addStyleTag({content:'html {font-size:200% !important}'});
  expect(await cards.nth(1).evaluate(el=>el.offsetTop)).toBeGreaterThan(await cards.nth(0).evaluate(el=>el.offsetTop));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
});

test('la cuadrícula del montaje tiene un título visible y permite abrir alternativas',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const title=page.getByRole('heading',{name:'Piezas de mi PC',exact:true});
  const slots=page.getByRole('list',{name:'Piezas de mi PC',exact:true});
  const cpu=slots.getByRole('button',{name:/Cambiar Procesador/});
  await expect(title).toBeVisible();
  await expect(slots).toHaveAccessibleDescription('Elige una pieza para ver alternativas.');
  await expect(slots.getByRole('listitem')).toHaveCount(8);
  const a=await title.boundingBox(),b=await slots.boundingBox();
  expect(a.y+a.height).toBeLessThan(b.y);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  const models=await slots.locator('.real-slot-model').allTextContents();
  await openCatalogFromSlot(page,cpu);
  await expect(page.getByRole('searchbox',{name:/Buscar por modelo/})).toBeFocused();
  await page.getByRole('link',{name:'Volver a mi PC',exact:true}).press('Enter');
  await expect(cpu).toBeFocused();
  expect(await slots.locator('.real-slot-model').allTextContents()).toEqual(models);
});
test('las piezas distinguen los avisos pendientes de los conflictos',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const gpu=page.locator('#real-build-slots button[data-type="gpu"]');
  const box=page.locator('#real-build-slots button[data-type="case"]');
  const cpu=page.locator('#real-build-slots button[data-type="cpu"]');
  const health=page.locator('#real-builder-health');
  await expect(gpu).not.toHaveAttribute('aria-describedby');
  await applyPreset(page,'Compacto · Mini-ITX');
  await expect(health).toHaveAttribute('data-level','ok');
  await expect(gpu).not.toHaveAttribute('aria-describedby');
  await expect(box).not.toHaveAttribute('aria-describedby');
  await expect(cpu).not.toHaveAttribute('aria-describedby');
  const search=page.locator('#real-search');
  await search.fill(pendingGpu.query);
  await page.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await expect(health).toHaveAttribute('data-level','pending');
  await expect(gpu).toHaveAccessibleDescription('Por comprobar');
  await expect(box).toHaveAccessibleDescription('Por comprobar');
  await expect(cpu).not.toHaveAttribute('aria-describedby');
  await search.fill('100-100000927BOX');
  await page.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).press('Enter');
  await expect(health).toHaveAttribute('data-level','issue');
  await expect(cpu).toHaveAccessibleDescription('En conflicto');
  await expect(gpu).toHaveAccessibleDescription('Por comprobar');
  const pageWidth=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  expect(pageWidth[0]).toBeLessThanOrEqual(pageWidth[1]);
  await applyPreset(page,'Compacto · Mini-ITX');
  await expect(cpu).not.toHaveAttribute('aria-describedby');
  await expect(gpu).not.toHaveAttribute('aria-describedby');
  await expect(box).not.toHaveAttribute('aria-describedby');
});

test('cada aviso de pieza abre su comprobación exacta y permite volver',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const slots=page.getByRole('list',{name:'Piezas de mi PC'});
  const gpu=slots.getByRole('button',{name:'Ver qué comprobar en Tarjeta gráfica',exact:true});
  const cpu=slots.getByRole('button',{name:'Ver conflicto de Procesador',exact:true});
  await expect(gpu).toHaveCount(0);
  await applyPreset(page,'Compacto · Mini-ITX');
  const search=page.locator('#real-search');
  await search.fill(pendingGpu.query);
  await page.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await expect(gpu).toHaveCount(1);
  await search.fill('100-100000927BOX');
  await page.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).press('Enter');
  const models=slots.locator('.real-slot-model');
  const original=await models.allTextContents();
  expect(await slots.locator('.real-slot').evaluateAll(cards=>cards.every(card=>{
    const model=card.querySelector('.real-slot-model');
    const footer=card.querySelector('.real-slot-footer');
    return card.scrollWidth<=card.clientWidth+1&&card.scrollHeight<=card.clientHeight+1&&
      model.getBoundingClientRect().bottom<=footer.getBoundingClientRect().top&&
      parseFloat(getComputedStyle(model).fontSize)>parseFloat(getComputedStyle(card.querySelector('.real-slot-top')).fontSize);
  }))).toBe(true);
  for(const [shortcut,kind] of [[gpu,'warning'],[cpu,'issue']]){
    expect(await shortcut.evaluate(el=>el.offsetHeight>=44&&el.scrollWidth<=el.clientWidth+1)).toBe(true);
    const target=page.locator('#'+await shortcut.getAttribute('aria-controls'));
    await expect(target).toHaveAttribute('id',new RegExp('^real-review-'+kind+'-'));
    await expect(target).toContainText(kind==='warning'?'Confirma las medidas pendientes de la gráfica':'sockets distintos');
    await shortcut.press('Enter');
    await expect(target).toBeFocused();
    let geometry;
    await expect.poll(async ()=>{
      // El aviso se abre dentro de la ventana de revisión, por debajo de su barra de título.
      geometry=await target.evaluate(el=>{
        const bar=document.querySelector('#dc-modal-bar').getBoundingClientRect();
        const bounds=el.getBoundingClientRect();
        return {top:bounds.top,bar:bar.bottom,height:innerHeight};
      });
      return geometry.top>=Math.max(0,geometry.bar)&&geometry.top<geometry.height-20;
    }).toBe(true).catch(error=>{throw new Error(kind+' '+JSON.stringify(geometry),{cause:error});});
    const back=page.locator('#real-checks').getByRole('link',{name:'Volver a mi montaje',exact:true});
    await page.keyboard.press('Tab');
    await expect(back).toBeFocused();
    await expect(back).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(back).toHaveCount(0);
    await expect(shortcut).toBeFocused();
    await expect(shortcut).toBeInViewport();
  }
  expect(await models.allTextContents()).toEqual(original);
  await expect(search).toHaveValue('100-100000927BOX');
  await applyPreset(page,'Compacto · Mini-ITX');
  await expect(cpu).toHaveCount(0);
});

test('recorre los avisos de una pieza sin mezclar conflictos ni cambiar el montaje',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await applyPreset(page,'Compacto · Mini-ITX');
  const search=page.locator('#real-search');
  await search.fill('A4 H2OX5 BLACK');
  await page.getByRole('button',{name:/Elegir Lian Li A4-H2O X5 negra/}).press('Enter');
  const slots=page.getByRole('list',{name:'Piezas de mi PC'});
  const selected=slots.locator('.real-slot-model');
  const original=await selected.allTextContents();
  const opener=slots.getByRole('button',{name:'Ver los 3 avisos de Caja',exact:true});
  await expect(opener).toHaveText('En conflicto · 3 avisos');
  await opener.press('Enter');
  const checks=page.locator('#real-checks');
  const back=checks.getByRole('link',{name:'Volver a mi montaje',exact:true});
  const messages=['La refrigeración supera la altura admitida por la caja.','Confirma la longitud de la fuente','Hasta tres ranuras'];
  for(const [i,msg] of messages.entries()){
    await expect(checks.locator('.real-review-message:focus')).toContainText(msg);
    await page.keyboard.press('Tab');
    await expect(back).toBeFocused();
    await page.keyboard.press('Tab');
    const nav=checks.getByRole('button',{name:(i<2?'Siguiente aviso':'Volver al primer aviso')+' ('+(i+1)+' de 3)',exact:true});
    await expect(nav).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(checks.locator('.real-review-message:focus')).toContainText(messages[0]);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(opener).toBeFocused();
  await expect(back).toHaveCount(0);
  expect(await selected.allTextContents()).toEqual(original);
  await expect(search).toHaveValue('A4 H2OX5 BLACK');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('ir a mi pieza deja su cabecera visible incluso en una pantalla baja',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:520});
  await page.goto(url+'/#catalogo-real');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const search=page.locator('#real-search');
  for(const [ref,id] of [['100-100000927BOX','ryzen-5600'],['100-100001015BOX','ryzen-7600'],['i9-10900X','intel-core-i9-10900x']]){
    await search.fill(ref);
    await (await inMore(page.locator('[data-compare-id="'+id+'"]'))).press('Enter');
  }
  await page.locator('#real-compare-jump').press('Enter');
  const panel=page.getByRole('region',{name:/Comparación técnica/});
  const button=panel.getByRole('button',{name:'Ir a mi pieza',exact:true});
  await button.evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().bottom-innerHeight+4,behavior:'instant'}));
  await button.press('Enter');
  const current=panel.getByRole('columnheader',{name:/Ryzen 5 7600/});
  await expect(current).toBeFocused();
  await expect.poll(()=>current.evaluate(el=>{
    const bar=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
    const rect=el.getBoundingClientRect();
    const region=el.closest('.real-compare-scroll').getBoundingClientRect();
    const labels=el.parentElement.firstElementChild.getBoundingClientRect();
    return {visible:rect.top>=Math.max(0,bar.bottom)&&rect.top<innerHeight-24,
      horizontal:Math.min(rect.right,region.right)>Math.max(rect.left,labels.right)+50};
  })).toEqual({visible:true,horizontal:true});
  await expect(search).toHaveValue('i9-10900X');
  await expect(page.getByRole('button',{name:/Cambiar Procesador/})).toContainText('Ryzen 5 7600');
});

test('volver de la revisión recupera el punto del catálogo y conserva la selección',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('MZ-V9P2T0BW');
  const card=pickButton(catalog,'Samsung 990 PRO 2 TB');
  await card.press('Enter');
  await expect(card).toHaveAttribute('aria-pressed','true');
  await card.focus();
  const original=await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'));
  const check=catalog.getByRole('link',{name:'Revisar el montaje',exact:true});
  await check.press('Enter');
  // La revisión es una ventana modal: al cerrarla el foco vuelve al acceso que la abrió.
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  await expect(page.locator('#real-checks')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(modalBackdrop(page)).toBeHidden();
  await expect(check).toBeFocused();
  await expect(card).toBeVisible();
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  expect(await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'))).toBe(original);
});

test('la revisión abierta desde su cuadro se cierra sin cambiar el montaje y conserva el buscador',async ({page})=>{
  // Antes se abría con el enlace #real-build-title; en el diseño C se abre desde «Revisar».
  await page.goto(url+'/#catalogo-real');
  await page.addStyleTag({content:'html {font-size:200% !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const models=await page.locator('#real-build-slots .real-slot-model').allTextContents();
  await search.fill('RTX 5070');
  await expect(catalog.locator('#real-coverage')).toHaveText(realProducts.length+' fichas documentadas · '+realBrands.length+' marcas');
  await openReview(page,'compat');
  await expect(modalClose(page)).toBeFocused();
  await closeModal(page);
  await expect(page.locator('.real-builder-check')).toBeFocused();
  await expect(search).toHaveValue('RTX 5070');
  expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(models);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});

test('guardar y recuperar una variante desde Monta tu PC conserva los filtros',async ({page,isMobile})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const shortcut=catalog.getByRole('link',{name:'Guardar'});
  const saved=page.locator('#real-saved'), title=saved.locator('summary');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await openCatalog(page);
  await search.fill('RTX 5070');
  if(isMobile)await shortcut.tap();
  else await shortcut.press('Enter');
  // «Mis montajes» se abre en ventana modal con el foco en «Cerrar» y el formulario a la vista.
  await expect(page.locator('#dc-modal-title')).toHaveText('Mis montajes');
  await expect(modalClose(page)).toBeFocused();
  await expect(saved).toHaveAttribute('open','');
  await expect(title).toBeHidden();
  const name=saved.getByRole('textbox',{name:'Nombre del montaje'});
  await expect(name).toBeInViewport();
  await name.focus();
  await name.fill('Mi configuración AM5');
  await saved.getByRole('button',{name:'Guardar copia'}).click();
  const load=saved.getByRole('button',{name:'Cargar montaje real: Mi configuración AM5'});
  await expect(load).toBeVisible();
  await saved.getByRole('link',{name:'Volver a Monta tu PC'}).press('Enter');
  await expect(modalBackdrop(page)).toBeHidden();
  await expect(shortcut).toBeFocused();
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await shortcut.press('Enter');
  await load.click();
  await closeModal(page);
  await openPresets(page);
  await expect(presetButton(page,'Gaming 1440p · AM5')).toHaveAttribute('aria-pressed','true');
  await closeModal(page);
  await openReview(page,'saved');
  await expect(search).toHaveValue('RTX 5070');
  await expect(saved.getByRole('button',{name:/^Comparar con mi montaje actual/}).first()).toBeVisible();
});
test('la cabecera identifica el ejemplo activo y el montaje personalizado sin cambiar las piezas',async ({page},testInfo)=>{
  if(testInfo.project.name==='movil-estrecho')await page.setViewportSize({width:320,height:590});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const label=page.locator('#real-builder-identity');
  const slots=page.locator('#real-build-slots .real-slot-model');
  await expect(label).toHaveText('Ejemplo: Gaming 1440p · AM5');
  await expect(slots).toHaveCount(8);
  const initial=await slots.allTextContents();
  // Con texto al 200% en 320 px la portada del diseño C empuja la cabecera del montaje bajo el pliegue.
  await label.scrollIntoViewIfNeeded();
  await expect(label).toBeInViewport();
  await applyPreset(page,'Compacto · Mini-ITX');
  await expect(label).toHaveText('Ejemplo: Compacto · Mini-ITX');
  await openPresets(page);
  await page.locator('#real-preset-undo').press('Enter');
  await closeModal(page);
  await expect(label).toHaveText('Ejemplo: Gaming 1440p · AM5');
  expect(await slots.allTextContents()).toEqual(initial);
  await openCatalogFromSlot(page,page.getByRole('button',{name:/Cambiar Almacenamiento/}));
  await page.locator('#real-search').fill('MZ-V9P2T0BW');
  await page.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).press('Enter');
  await expect(label).toHaveText('Mi montaje');
  const custom=await slots.allTextContents();
  expect(custom).not.toEqual(initial);
  await page.reload();
  await expect(label).toHaveText('Mi montaje');
  expect(await slots.allTextContents()).toEqual(custom);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('los ejemplos forman su propio bloque y no se confunden con guardar o exportar',async ({page,isMobile})=>{
  await page.goto(url+'/#real-builder');
  const builder=page.locator('#real-builder');
  const tools=builder.getByRole('group',{name:'Acciones de mi montaje'});
  await expect(tools.getByRole('link')).toHaveCount(2);
  await expect(tools.getByRole('button')).toHaveText(['Lista de compra']);
  // Diseño C: los ejemplos ya no comparten la portada con guardar/exportar; se abren en su propia ventana.
  await expect(page.locator('.real-builder-presets')).toBeHidden();
  await openPresets(page);
  await expect(page.locator('#dc-modal-title')).toHaveText('Montajes de ejemplo');
  const examples=page.getByRole('group',{name:'Montajes de ejemplo'});
  await expect(examples.getByRole('button')).toHaveCount(4);
  await expect(examples.getByRole('link')).toHaveCount(0);
  await expect(examples.locator('svg[aria-hidden="true"]')).toHaveCount(4);
  // En la ventana de ejemplos caben dos tarjetas por fila en escritorio y una en móvil.
  expect(await examples.getByRole('button').evaluateAll(cards=>cards.filter(c=>c.offsetTop===cards[0].offsetTop).length)).toBe(isMobile?1:3);
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await examples.evaluate(el=>document.documentElement.scrollWidth<=innerWidth&&
    [...el.querySelectorAll('.real-preset-card')].every(c=>
      c.offsetHeight>=44&&c.scrollWidth<=c.clientWidth+1&&c.scrollHeight<=c.clientHeight+1))).toBe(true);
  const load=examples.getByRole('button',{name:'Compacto · Mini-ITX',exact:true});
  await load.press('Enter');
  await expect(load).toHaveAttribute('aria-pressed','true');
  await expect(examples.getByText('En uso',{exact:true}).filter({visible:true})).toHaveCount(1);
  await closeModal(page);
  expect(await tools.locator('a').evaluateAll(links=>links.every(a=>a.offsetHeight>=44&&a.scrollWidth<=a.clientWidth+1))).toBe(true);
});

test('probar un ejemplo permite recuperar las ocho piezas sin alterar los filtros',async ({page})=>{
  await page.goto(url);
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const am4=presetButton(page,'Gaming 1080p · AM4');
  const am5=presetButton(page,'Gaming 1440p · AM5');
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const undo=page.locator('#real-preset-undo');
  const status=page.locator('#real-preset-status');
  const setSsd=catalog.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/});
  const presets=page.getByRole('group',{name:'Montajes de ejemplo'});
  await openPresets(page);
  await expect(presets).toHaveAccessibleDescription(/cambia el montaje completo/);
  await expect(am5).toHaveAccessibleDescription(/RTX 5070 · 32 GB DDR5/);
  await expect(am4).toHaveAccessibleDescription(/RTX 5060 · 16 GB DDR4/);
  await expect(mini).toHaveAccessibleDescription(/RTX 5070 · 32 GB DDR5/);
  await expect(am5.getByText('En uso',{exact:true})).toBeVisible();
  await expect(am4.getByText('En uso',{exact:true})).toBeHidden();
  await expect(undo).toBeHidden();
  await am5.click();
  await expect(undo).toBeHidden();
  await closeModal(page);
  await openCatalogFromSlot(page,slots.getByRole('button',{name:/Cambiar Almacenamiento/}),'click');
  await search.fill('MZ-V9P2T0BW');
  await setSsd.click();
  const custom=await slots.getByRole('button').allTextContents();
  await openPresets(page);
  await am4.click();
  await expect(undo).toBeVisible();
  await expect(status).toHaveText('Ejemplo cargado: Gaming 1080p · AM4.');
  await expect(am4.getByText('En uso',{exact:true})).toBeVisible();
  await expect(presets.getByText('En uso',{exact:true}).filter({visible:true})).toHaveCount(1);
  await am4.click();
  await undo.press('Enter');
  await expect(am4).toBeFocused();
  await expect(status).toHaveText('Montaje anterior recuperado.');
  await expect(presets.getByText('En uso',{exact:true}).filter({visible:true})).toHaveCount(0);
  expect(await slots.getByRole('button').allTextContents()).toEqual(custom);
  await closeModal(page);
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(catalog.locator('#real-replace-title')).toHaveText('Cambiar pieza: Almacenamiento');
  await page.reload();
  expect(await slots.getByRole('button').allTextContents()).toEqual(custom);
  await openPresets(page);
  await am4.click();
  await mini.click();
  await undo.click();
  await expect(am4).toHaveAttribute('aria-pressed','true');
  await expect(undo).toBeHidden();
  await am5.click();
  await closeModal(page);
  await openCatalog(page);
  await search.fill('MZ-V9P2T0BW');
  await setSsd.click();
  await openPresets(page);
  await expect(undo).toBeHidden();
  await expect(status).toBeEmpty();
});

test('previsualiza las piezas de un ejemplo sin cargarlo hasta decidir',async ({page,isMobile})=>{
  await page.goto(url+'/#real-builder');
  if(isMobile)await page.addStyleTag({content:'html {font-size:200% !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  const original=await slots.getByRole('button').allTextContents();
  const storage=catalog.getByRole('button',{name:/Cambiar Almacenamiento/});
  await openCatalogFromSlot(page,storage);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('MZ-V9P2T0BW');
  const saved=await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'));
  await openPresets(page);
  const toggle=page.locator('#real-preset-preview-toggle');
  const panel=page.locator('#real-preset-preview');
  const apply=panel.getByRole('button',{name:'Usar este PC',exact:true});
  await toggle.press('Enter');
  await expect(panel.getByRole('status')).toHaveText('Cambiarían 5 de 8 piezas.');
  await expect(panel.getByRole('list',{name:'Piezas que cambiarían'}).getByRole('listitem')).toHaveCount(5);
  await expect(panel.locator('#real-preset-preview-checks')).toBeHidden();
  await expect(panel).not.toContainText('Por comprobar:');
  await expect(panel).toContainText('Cooler Master MasterBox NR200');
  expect(await slots.getByRole('button').allTextContents()).toEqual(original);
  expect(await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'))).toBe(saved);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  const select=panel.getByRole('combobox',{name:'Ejemplo para comparar'});
  await select.selectOption('am5');
  await expect(panel.getByRole('status')).toHaveText('Ya usas esta configuración.');
  await expect(apply).toBeDisabled();
  await select.selectOption('am4');
  await expect(panel.getByRole('status')).toHaveText('Cambiarían 7 de 8 piezas.');
  await expect(panel).not.toContainText('Por comprobar:');
  await panel.getByRole('button',{name:'Cerrar vista previa',exact:true}).press('Enter');
  await expect(toggle).toBeFocused();
  expect(await slots.getByRole('button').allTextContents()).toEqual(original);
  await toggle.press('Enter');
  await select.selectOption('sff');
  await apply.press('Enter');
  const mini=presetButton(page,'Compacto · Mini-ITX');
  await expect(mini).toBeFocused();
  await expect(mini).toHaveAttribute('aria-pressed','true');
  await expect(apply).toBeHidden();
  await page.getByRole('button',{name:'Recuperar mi montaje anterior',exact:true}).press('Enter');
  expect(await slots.getByRole('button').allTextContents()).toEqual(original);
  await closeModal(page);
  await expect(search).toHaveValue('MZ-V9P2T0BW');
});
test('el estado del montaje enlaza a las alternativas de cada pieza incompatible',async ({page})=>{
  await page.goto(url);
  const health=page.locator('#real-builder-health');
  await expect(health).toHaveText('Todo encaja');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await openCatalog(page);
  await search.fill('100-100000927BOX');
  await catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).click();
  await expect(health).toContainText('conflicto');
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  const cpuSlot=slots.getByRole('button',{name:/Cambiar Procesador/});
  await expect(cpuSlot).toHaveAccessibleDescription('En conflicto');
  await expect(slots.getByRole('button',{name:/Cambiar Placa base/})).toHaveAccessibleDescription('En conflicto');
  await expect(slots.getByRole('button',{name:/Cambiar Almacenamiento/})).not.toHaveAttribute('aria-describedby');
  await page.getByRole('link',{name:'Revisar montaje',exact:true}).click();
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  const checks=page.locator('#real-checks');
  await expect(checks).toHaveAttribute('data-level','issue');
  // Se ve el motivo con su arreglo, una sola vez.
  await expect(page.locator('.real-build .conflict-fix').getByRole('button').first()).toBeInViewport();
  await expect(page.locator('.real-build .conflict-fix')).toContainText('El procesador y la placa usan sockets distintos.');
  await expect(checks.getByRole('heading',{name:'Qué corregir primero'})).toBeHidden();
  // Desde el aviso de la pieza se llega a su conflicto, con las alternativas de cada una.
  await closeModal(page);
  await slots.getByRole('button',{name:'Ver conflicto de Procesador',exact:true}).click();
  await expect(page.locator('.real-build .conflict-fix p').first()).toBeHidden();
  await expect(checks.getByRole('heading',{name:'Qué corregir primero'})).toBeVisible();
  expect(await checks.evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector('#real-summary'))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  const issue=checks.locator('li').filter({hasText:'El procesador y la placa usan sockets distintos.'});
  await expect(issue.getByRole('button',{name:'Ver alternativas de Placa base'})).toBeVisible();
  await issue.getByRole('button',{name:'Ver alternativas de Procesador'}).press('Enter');
  await expect(search).toBeFocused();
  await expect(catalog.locator('#real-replace-title')).toHaveText('Cambiar pieza: Procesador');
  await expect(catalog.locator('#real-replace-current')).toHaveText('AMD Ryzen 5 5600');
  await search.fill('100-100001015BOX');
  await catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 7600/}).click();
  await expect(health).toHaveText('Todo encaja');
  await expect(issue).toHaveCount(0);
  await expect(cpuSlot).not.toHaveAttribute('aria-describedby');
  const panel=catalog.locator('#real-replace');
  await expect(panel.getByRole('status')).toContainText('Todo encaja');
  const checkAgain=panel.getByRole('link',{name:'Revisar el montaje tras el cambio'});
  await checkAgain.press('Enter');
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  await expect(modalClose(page)).toBeFocused();
  await expect(checks).toContainText('Todo encaja');
  await page.keyboard.press('Escape');
  await expect(checkAgain).toBeFocused();
  await expect(search).toHaveValue('100-100001015BOX');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await panel.getByRole('button',{name:'Deshacer cambio',exact:true}).press('Enter');
  await expect(checkAgain).toBeHidden();
  await expect(checks).toHaveAttribute('data-level','issue');
});
test('la confirmación de cambio agrupa revisar y deshacer antes de la navegación',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const panel=page.locator('#real-replace');
  const search=page.getByRole('searchbox',{name:/Buscar por modelo/});
  await openCatalogFromSlot(page,page.getByRole('button',{name:/Cambiar Almacenamiento/}));
  const actions=panel.getByRole('group',{name:'Acciones del cambio'});
  const status=panel.getByRole('status');
  await expect(actions).toBeHidden();
  await expect(status).toBeEmpty();
  await search.fill('MZ-V9P2T0BW');
  await page.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).press('Enter');
  await expect(status).toContainText('Samsung 990 PRO 2 TB');
  await expect(status).toContainText('Todo encaja');
  await expect(actions).toBeVisible();
  const review=actions.getByRole('link',{name:'Revisar el montaje tras el cambio'});
  const undo=actions.getByRole('button',{name:'Deshacer cambio',exact:true});
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await review.focus();
  await page.keyboard.press('Tab');
  await expect(undo).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(panel.locator('#real-replace-back')).toBeFocused();
  await undo.press('Enter');
  await expect(status).toContainText('Cambio deshecho');
  await expect(actions).toBeHidden();
  await expect(search).toBeFocused();
});
test('la revisión mixta separa conflictos de comprobaciones y permite saltar entre ellos',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const checks=page.locator('#real-checks');
  const jumps=checks.getByRole('group',{name:'Ir a los resultados de la revisión'});
  await expect(jumps).toHaveCount(0);
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await expect(jumps).toHaveCount(0);
  await expect(checks).toContainText('Todo encaja');
  await expect(checks).not.toContainText('te falta mirar');
  await search.fill(pendingGpu.query);
  await catalog.getByRole('button',{name:pendingGpu.choose}).click();
  await expect(checks).toContainText('te falta mirar');
  await search.fill('100-100000927BOX');
  await catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).click();
  await openConflict(page,'cpu');
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  await expect(checks).toHaveAttribute('data-level','issue');
  const pending=jumps.getByRole('button',{name:'1 cosa por mirar'});
  const issue=jumps.getByRole('button',{name:'1 conflicto'});
  await pending.press('Enter');
  const pendingTitle=checks.getByRole('heading',{name:'Te falta mirar (1)'});
  await expect(pendingTitle).toBeFocused();
  await expect(pendingTitle).toBeInViewport();
  await expect(pendingTitle.locator('..')).toContainText('medidas pendientes de la gráfica');
  await expect(search).toHaveValue('100-100000927BOX');
  await issue.press('Enter');
  await expect(checks.getByRole('heading',{name:'Qué corregir primero'})).toBeFocused();
  await expect(checks.getByRole('heading',{name:'Qué corregir primero'})).toBeInViewport();
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await pending.press('Enter');
  await expect(pendingTitle).toBeFocused();
  await expect(pendingTitle).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>innerWidth));
  await closeModal(page);
  await search.fill('100-100001015BOX');
  await catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 7600/}).click();
  await openReview(page,'compat');
  await expect(jumps).toHaveCount(0);
  await expect(pendingTitle).toBeVisible();
  await expect(checks).toHaveAttribute('data-level','pending');
});

test('cada aviso identifica visualmente sus piezas antes de la explicación',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const checks=page.locator('#real-checks');
  await applyPreset(page,'Compacto · Mini-ITX');
  await page.locator('#real-search').fill(pendingGpu.query);
  await page.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await page.locator('#real-search').fill('100-100000927BOX');
  await page.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).press('Enter');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await openReview(page,'compat');
  // La lista exacta que se ve al llegar desde una pieza.
  await checks.evaluate(el=>el.toggleAttribute('data-exact',true));
  for(const [section,type,action] of [
    ['#real-review-conflicts',/Procesador/,'button'],
    ['#real-review-pending',/Caja/,'a'],
  ]){
    const item=checks.locator(section+' li').first();
    const badges=item.getByRole('group',{name:'Piezas implicadas'});
    await expect(badges).toContainText(type);
    await expect(badges.locator('span')).toHaveCount(2);
    const explanation=item.locator('.real-review-message');
    await expect(explanation).toBeVisible();
    const labelBox=await badges.boundingBox();
    const messageBox=await explanation.boundingBox();
    expect(labelBox.y+labelBox.height).toBeLessThanOrEqual(messageBox.y);
    expect(await badges.evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(Math.ceil(labelBox.width));
    await explanation.focus();
    await page.keyboard.press('Tab');
    await expect(item.locator(action).first()).toBeFocused();
  }
});

test('la revisión compacta presenta cada aviso encima de sus acciones sin recortes',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const checks=page.locator('#real-checks');
  await expect(checks.locator('.real-check-icon')).toHaveText('✓');
  await expect(checks.locator('.real-check-count')).toHaveCount(0);
  await expect(checks.locator('.real-check-label')).toContainText('Todo encaja');
  await applyPreset(page,'Compacto · Mini-ITX');
  await expect(checks.locator('.real-check-icon')).toHaveText('✓');
  await expect(checks.locator('.real-check-label')).toContainText('Todo encaja');
  await page.locator('#real-search').fill(pendingGpu.query);
  await page.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await expect(checks.locator('.real-check-icon')).toHaveText('?');
  await page.locator('#real-search').fill('100-100000927BOX');
  await page.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).press('Enter');
  await expect(checks.locator('.real-check-icon')).toHaveText('!');
  await expect(checks.locator('.real-check-icon')).toHaveAttribute('aria-hidden','true');
  await expect(checks.locator('.real-check-count')).toHaveCount(0);
  await expect(page.locator('#real-build-slots .real-slot-model')).toHaveCount(8);
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await openReview(page,'compat');
  // La lista exacta que se ve al llegar desde una pieza.
  await checks.evaluate(el=>el.toggleAttribute('data-exact',true));
  expect(await checks.evaluate(el=>{
    const row=(selector,actions)=>{
      const group=el.querySelector(selector);
      return [...group.querySelectorAll('li')].every(item=>
        item.scrollWidth<=item.clientWidth+1&&
        item.querySelector('.real-review-message').getBoundingClientRect().bottom<=item.querySelector(actions).getBoundingClientRect().top&&
        [...item.querySelectorAll('button,a')].every(control=>control.offsetHeight>=44&&control.scrollWidth<=control.clientWidth+1));
    };
    return document.documentElement.scrollWidth<=innerWidth&&row('.real-check-conflicts','.real-issue-actions')&&row('.real-check-pending','.real-pending-sources');
  })).toBe(true);
});

test('catálogo real: ficha oficial, búsqueda por SKU, incompatibilidad, preset y persistencia',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await expect(catalog.getByRole('article')).toHaveCount(realPageSize);
  await expect(catalog.getByRole('link',{name:/Ficha oficial de ASUS Dual GeForce RTX 5070/,includeHidden:true}).first()).toHaveAttribute('href',/^https:\/\/www\.asus\.com\//);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('MZ-V9P2T0BW');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  const disk=catalog.getByRole('article');
  await expect(disk.locator('.real-price-state')).toHaveText('Sin precio verificado');
  await expect(specValue(disk,'PVP oficial de lanzamiento')).toContainText('387,99 €');
  await expect(disk.locator('.real-launch-price-note')).toContainText('no una oferta actual');
  await search.fill('100-100000927BOX');
  const alternate=catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/});
  await expect(alternate).toHaveAccessibleDescription(/sockets distintos/);
  await alternate.click();
  await expect(page.locator('#real-checks')).toContainText('sockets distintos');
  await expect(page.locator('#compat')).toHaveCount(0);
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
  await page.reload();
  await expect(presetButton(page,'Gaming 1080p · AM4')).toHaveAttribute('aria-pressed','true');
  await page.getByRole('link',{name:'Compartir',exact:true}).click();
  await expect(page.locator('#dc-modal-title')).toHaveText('Compartir');
  await openDetails(page.locator('#real-output-more'));
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Descargar lista (.txt)'}).click();
  const file=await download;
  expect(file.suggestedFilename()).toBe('PiezaClave-componentes-reales.txt');
  const list=await readFile(await file.path(),'utf8');
  expect(list).toMatch(/DUAL-RTX5060-O8G/);
  expect(list).not.toContain('€');
  await closeModal(page);
  await catalog.getByRole('combobox',{name:'Tipo de pieza'}).selectOption('gpu');
  await expect(catalog.getByRole('article')).toHaveCount(Math.min(realPageSize,realProducts.filter(p=>p.type==='gpu').length));
  await search.fill('inexistente');
  await expect(page.locator('#real-results')).toContainText('No hay modelos');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
});

test('catálogo ampliado: paginación, marca, año y fichas que no se pueden añadir',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const first=catalog.getByRole('article').first();
  const firstName=await first.getByRole('heading').innerText();
  const paging=catalog.getByRole('navigation',{name:'Páginas del catálogo',exact:true});
  await paging.getByRole('button',{name:'Siguiente',exact:true}).click();
  await expect(first.getByRole('heading')).not.toHaveText(firstName);
  await paging.getByRole('button',{name:'Anterior',exact:true}).click();
  await expect(first.getByRole('heading')).toHaveText(firstName);
  await catalog.getByRole('combobox',{name:'Año de lanzamiento'}).selectOption('2016-2019');
  await catalog.getByRole('combobox',{name:'Marca',exact:true}).selectOption('Intel');
  await expect(first.getByRole('heading')).toContainText('Intel');
  const only=realProducts.find(p=>p.browseOnly);
  await catalog.getByRole('combobox',{name:'Año de lanzamiento'}).selectOption('');
  await catalog.getByRole('combobox',{name:'Marca',exact:true}).selectOption(only.brand);
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill(only.reference);
  const informational=catalog.getByRole('article').filter({has:page.getByRole('heading',{name:only.brand+' '+only.model,exact:true})});
  await expect(informational).toContainText('Solo ficha informativa');
  await expect(informational.getByRole('button',{name:/Elegir/})).toHaveCount(0);
  await catalog.getByRole('checkbox',{name:/Solo piezas/}).check();
  await expect(informational).toHaveCount(0);
});
test('al paginar mantiene el montaje y deja el inicio de los resultados a la vista',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const search=page.locator('#real-search'), first=page.locator('#real-parts article').first();
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  await openCatalogFromSlot(page,'gpu');
  await search.fill('RTX');
  const firstModel=await first.getByRole('heading').innerText();
  await (await cardAction(first,{name:/Comparar ficha/})).click();
  await page.locator('#real-compare-jump').press('Enter');
  const compare=page.locator('#real-comparison');
  await expect(compare).toBeVisible();
  const label=page.locator('#real-page-label'), next=page.locator('#real-next');
  const previous=page.locator('#real-prev');
  async function checkPosition(){
    await expect(label).toBeFocused();
    const positions=await page.evaluate(()=>{
      const dock=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
      const nav=document.querySelector('#real-paging').getBoundingClientRect();
      const title=document.querySelector('#real-parts article h3').getBoundingClientRect();
      return {dockBottom:dock.bottom,navTop:nav.top,titleBottom:title.bottom,viewport:innerHeight};
    });
    expect(positions.navTop).toBeGreaterThanOrEqual(positions.dockBottom+3);
    expect(positions.titleBottom).toBeLessThan(positions.viewport);
  }
  await next.press('Enter');
  await expect(label).toHaveText(/^Página 2 de /);
  await expect(first.getByRole('heading')).not.toHaveText(firstModel);
  await checkPosition();
  await expect(compare).toBeVisible();
  await label.press('Shift+Tab');
  await expect(previous).toBeFocused();
  await previous.press('Enter');
  await expect(label).toHaveText(/^Página 1 de /);
  await expect(first.getByRole('heading')).toHaveText(firstModel);
  await checkPosition();
  await expect(search).toHaveValue('RTX');
  expect(await models.allTextContents()).toEqual(before);
});

test('retoma la página de resultados al volver a las alternativas de una pieza',async ({page,isMobile})=>{
  await page.goto(url+'/#real-builder');
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  const search=page.locator('#real-search'), label=page.locator('#real-page-label');
  const first=page.locator('#real-parts article h3').first();
  const jump=page.locator('#real-replace-jump');
  async function switchTo(type){
    await openPieceJump(page);
    await jump.getByLabel('Alternativas para otra pieza').selectOption(type);
    const submit=jump.getByRole('button',{name:'Ver alternativas',exact:true});
    if(isMobile)await submit.tap();else await submit.press('Enter');
  }
  await openCatalogFromSlot(page,'gpu');
  await search.fill('RTX');
  const firstPage=await first.innerText();
  await page.locator('#real-next').press('Enter');
  const secondPage=await first.innerText();
  expect(secondPage).not.toBe(firstPage);
  const back=page.getByRole('link',{name:'Volver a mi pieza',exact:true});
  if(isMobile)await back.tap();else await back.press('Enter');
  const gpu=page.locator('#real-slot-gpu');
  await expect(gpu).toBeFocused();
  await expect(gpu.getByText('Ver pág. 2',{exact:true})).toBeVisible();
  await expect(gpu).toHaveAccessibleName(/Cambiar Tarjeta gráfica.*Ver página 2 de alternativas/);
  await expect(page.locator('#real-slot-ram').getByText('Cambiar',{exact:true})).toBeVisible();
  await openCatalogFromSlot(page,gpu,isMobile?'tap':'enter');
  await expect(label).toBeFocused();
  await expect(first).toHaveText(secondPage,{useInnerText:true});
  await expect(first).toBeInViewport();
  await switchTo('ram');
  await expect(search).toHaveValue('');
  await expect(isMobile?page.locator('#real-search-visible-label'):search).toBeFocused();
  await switchTo('gpu');
  await expect(search).toHaveValue('RTX');
  await expect(label).toHaveText(/^Página 2 de /);
  await expect(label).toBeFocused();
  await expect(first).toHaveText(secondPage,{useInnerText:true});
  await expect(page.locator('#real-paging-bottom [data-page-label]')).toHaveText(await label.innerText());
  const position=await page.evaluate(()=>({
    dock:(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect().bottom,
    pager:document.querySelector('#real-paging').getBoundingClientRect().top,
    viewport:innerHeight
  }));
  expect(position.pager).toBeGreaterThanOrEqual(position.dock+3);
  expect(position.pager).toBeLessThan(position.viewport);
  await search.fill('RTX 5070');
  await expect(first).toBeVisible();
  expect(await label.textContent()).not.toMatch(/^Página 2 de /);
  await expect(gpu.getByText('Ver alternativas',{exact:true})).toBeVisible();
  await expect(gpu).toHaveAccessibleName(/Cambiar Tarjeta gráfica.*Ver alternativas/);
  expect(await models.allTextContents()).toEqual(original);
});

test('avanza al acabar de leer las fichas con ambas botoneras sincronizadas',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openCatalogFromSlot(page,'gpu');
  const search=page.locator('#real-search'), models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  // Una búsqueda con varias páginas, no todas las RTX: se recorren una a una.
  await search.fill('MSI RTX 5060');
  const top=page.getByRole('navigation',{name:'Páginas del catálogo',exact:true});
  const end=page.getByRole('navigation',{name:'Páginas del catálogo al final de las fichas',exact:true});
  const topLabel=top.locator('[data-page-label]'), bottomLabel=end.locator('[data-page-label]');
  const back=end.getByRole('button',{name:'Anterior',exact:true});
  const next=end.getByRole('button',{name:'Siguiente',exact:true});
  const last=page.locator('#real-parts article').last();
  await expect(topLabel).toHaveText(/^Página 1 de /);
  await expect(back).toBeDisabled();
  await expect(bottomLabel).toHaveText(await topLabel.innerText());
  const lastSource=last.getByRole('link',{name:/Ficha oficial/});
  await (await cardAction(last,{name:/Comparar precios/})).press('Tab');
  await expect(lastSource).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(next).toBeFocused();
  await expect(next).toBeInViewport();
  await next.press('Enter');
  await expect(topLabel).toBeFocused();
  await expect(topLabel).toHaveText(/^Página 2 de /);
  await expect(bottomLabel).toHaveText(await topLabel.innerText());
  const total=Number((await topLabel.innerText()).split(' de ')[1]);
  for(let n=2;n<total;n++)await next.press('Enter');
  await expect(next).toBeDisabled();
  await expect(top.getByRole('button',{name:'Siguiente',exact:true})).toBeDisabled();
  await expect(bottomLabel).toHaveText('Página '+total+' de '+total);
  await back.press('Enter');
  await expect(topLabel).toBeFocused();
  await expect(bottomLabel).toHaveText('Página '+(total-1)+' de '+total);
  await expect(search).toHaveValue('MSI RTX 5060');
  expect(await models.allTextContents()).toEqual(before);
  await search.fill('MZ-V9P2T0BW');
  await expect(top).toBeHidden();
  await expect(end).toBeHidden();
});

test('los desplegables de revisión comparten estructura y se abren con texto ampliado',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const slots=await page.locator('#real-build-slots .real-slot-model').allTextContents();
  // Diseño C: «Tus piezas» sigue siendo un desplegable dentro de la revisión…
  await openReview(page,'compat');
  const details=page.locator('#real-summary-panel');
  const toggle=details.locator(':scope > summary.real-disclosure-toggle');
  await expect(toggle.locator('.real-disclosure-icon')).toHaveAttribute('aria-hidden','true');
  await expect(toggle.locator('.real-disclosure-chevron')).toHaveAttribute('aria-hidden','true');
  expect(await toggle.evaluate(el=>{
    const [icon,copy,chevron]=[...el.children].map(c=>c.getBoundingClientRect());
    return icon.width<=28&&icon.right<=copy.left&&copy.right<=chevron.left&&el.offsetHeight>=44&&
      chevron.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;
  })).toBe(true);
  await toggle.press('Enter');
  await expect(details).toHaveAttribute('open','');
  await expect(toggle).toBeFocused();
  expect(await toggle.locator('.real-disclosure-chevron').evaluate(el=>getComputedStyle(el).transform)).not.toBe('none');
  await toggle.press('Space');
  await expect(details).not.toHaveAttribute('open','');
  // …y holguras, Mis montajes y Exportar se abren ya desplegados en su propia pestaña, sin cabecera plegable.
  for(const [tab,id] of [['clearances','#real-clearances'],['saved','#real-saved'],['output','#real-output']]){
    await openReview(page,tab);
    const panel=page.locator(id);
    await expect(panel).toHaveAttribute('open','');
    await expect(panel).toBeVisible();
    await expect(panel.locator(':scope > summary')).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await closeModal(page);
  expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(slots);
});

test('la página actual es legible y ambos botones encajan con texto ampliado',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:620});
  await page.goto(url+'/#catalogo-real');
  const search=page.locator('#real-search');
  await search.fill('RTX');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  for(const id of ['#real-paging','#real-paging-bottom']){
    const nav=page.locator(id);
    await expect(nav.locator('[data-page-label]')).toHaveText(/^Página 1 de /);
    await expect(nav.getByRole('button',{name:'Anterior',exact:true})).toBeDisabled();
    await expect(nav.locator('.real-page-command').first()).toBeHidden();
    await expect(nav.locator('.real-page-arrow').first()).toBeVisible();
    expect(await nav.evaluate(el=>{
      const label=el.querySelector('[data-page-label]').getBoundingClientRect();
      const buttons=[...el.querySelectorAll('button')];
      const [a,b]=buttons.map(button=>button.getBoundingClientRect());
      const layoutOk=a.right<=label.left&&label.right<=b.left&&
        a.top<label.bottom&&label.top<a.bottom&&b.top<label.bottom&&label.top<b.bottom&&
        a.width>=44&&b.width>=44&&el.getBoundingClientRect().height<=Math.max(label.height,a.height,b.height)+8.1;
      return layoutOk&&Math.abs(a.width-b.width)<1&&
        buttons.every(button=>button.offsetHeight>=44&&button.scrollWidth<=button.clientWidth+1)&&
        document.documentElement.scrollWidth<=innerWidth;
    })).toBe(true);
  }
  await page.locator('#real-paging-bottom').getByRole('button',{name:'Siguiente',exact:true}).press('Enter');
  const current=page.locator('#real-page-label');
  await expect(page.locator('#real-prev .real-page-arrow')).toBeVisible();
  await expect(page.locator('#real-next .real-page-command')).toBeHidden();
  await expect(current).toHaveText(/^Página 2 de /);
  await expect(current).toBeFocused();
  await expect(current).toBeInViewport();
  await expect(search).toHaveValue('RTX');
});

test('desde la última ficha vuelve al buscador sin cambiar resultados ni montaje',anchoPropio,async ({page,isMobile})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const search=page.getByRole('searchbox',{name:/Buscar por modelo/});
  const back=page.getByRole('button',{name:'Volver al buscador',exact:true});
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  async function returnToSearch(){
    if(isMobile)await back.tap();else await back.press('Enter');
    await expect(search).toBeFocused();
    const position=await page.evaluate(()=>({
      dock:(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect().bottom,
      search:document.querySelector('#real-search').getBoundingClientRect().top,
      viewport:innerHeight,
      width:innerWidth,documentWidth:document.documentElement.scrollWidth
    }));
    expect(position.search).toBeGreaterThanOrEqual(position.dock+4);
    expect(position.search).toBeLessThan(position.viewport);
    expect(position.documentWidth).toBeLessThanOrEqual(position.width);
  }
  await openCatalog(page);
  await search.fill('MZ-V9P2T0BW');
  await expect(page.locator('#real-parts article')).toHaveCount(1);
  await expect(page.locator('#real-paging-bottom')).toBeHidden();
  const card=page.locator('#real-parts article');
  const source=card.getByRole('link',{name:/Ficha oficial/});
  await (await cardAction(card,{name:/Comparar precios/})).press('Tab');
  await expect(source).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(back).toBeFocused();
  await returnToSearch();
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await openCatalogFromSlot(page,'gpu');
  await search.fill('RTX');
  await page.locator('#real-next').press('Enter');
  await returnToSearch();
  await expect(search).toHaveValue('RTX');
  await expect(page.locator('#real-page-label')).toHaveText(/^Página 2 de /);
  expect(await models.allTextContents()).toEqual(original);
  await search.fill('sin-coincidencias-xyz');
  await expect(back).toBeHidden();
});

test('los HDD aparecen y se añaden al montaje con resumen SATA',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill('ST8000DM004');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await catalog.getByRole('button',{name:/Elegir Seagate BarraCuda 8 TB/}).click();
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
  await openSummary(page);
  await expect(page.locator('#real-summary')).toContainText('Seagate BarraCuda 8 TB');
});
test('el montaje distingue una incompatibilidad de un cable de GPU por comprobar',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('GV-R9070GAMING OC-16GD');
  await catalog.getByRole('button',{name:/Elegir Gigabyte Radeon RX 9070/}).click();
  // La fuente del montaje inicial ya documenta sus cables PCIe: se usa una que no.
  await search.fill('BN343');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Power 12 M 750 W/}).click();
  await expect(page.locator('#real-checks')).toContainText('te falta mirar');
  await expect(page.locator('#real-checks')).toContainText('cables PCIe independientes');
  await search.fill('VERTEX GX ATX 3.1 750 W');
  await catalog.getByRole('button',{name:/Elegir Seasonic VERTEX GX 750 W/}).click();
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
});
test('«Añadir a mi montaje» pone la pieza en el PC y se puede recuperar el de antes',async ({page})=>{
  await page.goto(url+'/disipadores/arctic-freezer36-co/');
  await page.getByRole('link',{name:/^Añadir a mi montaje/}).click();
  const slot=page.locator('#real-slot-cooler');
  await expect(slot).toContainText('Freezer 36 CO');
  const status=page.locator('#real-shared-load-status');
  await expect(status).toHaveText('ARCTIC Freezer 36 CO ya está en tu PC.');
  await expect(status).toBeInViewport();
  await expect(page).not.toHaveURL(/anadir=/);
  await page.reload();
  await expect(slot).toContainText('Freezer 36 CO');
  await expect(status).toHaveText('');
  await page.goto(url+'/?anadir=intel-core-i5-12400f');
  await expect(page.locator('#build-fix')).toContainText('sockets distintos');
  await page.locator('#real-shared-undo').click();
  await expect(page.locator('#real-slot-cpu')).not.toContainText('12400F');
});
test('el buscador del catálogo entiende frases y compatibilidad, y se puede ordenar por precio',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const search=page.locator('#real-search'), results=page.locator('#real-results');
  await search.fill('disipador am5');
  await expect(results).toContainText('Refrigeración · precio de menor a mayor');
  await search.fill('placa para i5 12400f');
  await expect(results).toContainText('Placas base para «i5 12400f»');
  await expect(page.locator('#real-parts article').first()).toContainText('LGA1700');
  await search.fill('zzzzqq');
  await expect(results).toContainText('No hay modelos que coincidan.');
  await search.fill('placa am5');
  await page.locator('#real-order').evaluate(select=>{
    select.closest('details').open=true;
  });
  await page.locator('#real-order').selectOption('price');
  await expect(results).toContainText('modelos');
  await expect(results).not.toContainText('menor a mayor');
});
test('enlace directo a una ficha sin cambiar el montaje y búsqueda de referencias sin guiones',async ({page})=>{
  await page.goto(url+'/?pieza=samsung-990-pro-2tb#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(catalog.getByRole('article').first()).toContainText('990 PRO 2 TB');
  await openSummary(page);
  await expect(page.locator('#real-summary')).toContainText('Samsung 990 PRO 1 TB');
  await closeModal(page);
  await catalog.getByRole('button',{name:'Limpiar filtros',exact:true}).click();
  await expect(search).toBeFocused();
  await expect(page).not.toHaveURL(/pieza=/);
  await search.fill('mzv9p2t0bw');
  await expect(catalog.getByRole('article').first()).toContainText('990 PRO 2 TB');
  const card=catalog.getByRole('article').first();
  const source=card.getByRole('link',{name:/Ficha oficial de Samsung 990 PRO 2 TB/});
  const select=pickButton(card,'Samsung 990 PRO 2 TB');
  const compare=await cardAction(card,{name:/Comparar ficha: Samsung 990 PRO 2 TB/});
  await expect(card.getByRole('button',{name:/Copiar enlace/i})).toHaveCount(0);
  await expect(source).toHaveAttribute('href',/^https:\/\//);
  await expect(source).toHaveAttribute('target','_blank');
  await expect(card).toContainText('Revisada:');
  const limits=await card.boundingBox(), add=await select.boundingBox(), cmp=await compare.boundingBox();
  expect(add.y+add.height).toBeLessThanOrEqual(cmp.y);
  expect(add.height).toBeGreaterThanOrEqual(44);
  expect(cmp.height).toBeGreaterThanOrEqual(44);
  expect(add.x).toBeLessThanOrEqual(cmp.x);
  expect(add.x+add.width).toBeLessThanOrEqual(limits.x+limits.width);
  expect(cmp.x+cmp.width).toBeLessThanOrEqual(limits.x+limits.width);
  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed','true');
  await select.click();
  await expect(select).toHaveAttribute('aria-pressed','true');
  await expect(catalog.getByRole('list',{name:'Piezas de mi PC'})).toContainText('Samsung 990 PRO 2 TB');
});
test('filtro para mi montaje: oculta avisos, se actualiza al cambiar la fuente y no cambia por sí solo el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const filter=catalog.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true});
  // Fuente sin cables PCIe documentados: deja la gráfica con una comprobación pendiente.
  await search.fill('BN343');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Power 12 M 750 W/}).click();
  await search.fill('GV-R9070GAMING OC-16GD');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await filterChoice(filter,'strict').check();
  await expect(catalog.getByRole('article')).toHaveCount(0);
  await expect(page.locator('#real-compat-filter-status')).toContainText('1 ficha oculta');
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
  await search.fill('VERTEX GX ATX 3.1 750 W');
  const psu=pickButton(catalog,'Seasonic VERTEX GX 750 W');
  await psu.focus();
  await psu.press('Enter');
  await expect(psu).toHaveAttribute('aria-pressed','true');
  await expect(psu).toBeFocused();
  await search.fill('GV-R9070GAMING OC-16GD');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await expect(catalog.getByRole('button',{name:/Elegir Gigabyte Radeon RX 9070/})).toHaveAttribute('aria-pressed','false');
  await search.fill('BN343');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Power 12 M 750 W/}).click();
  await search.fill('GV-R9070GAMING OC-16GD');
  await expect(catalog.getByRole('article')).toHaveCount(0);
  // La fuente del ejemplo AM5 documenta sus cables PCIe: la gráfica vuelve a mostrarse.
  await applyPreset(page,'Gaming 1440p · AM5','click');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await catalog.getByRole('button',{name:'Limpiar filtros'}).click();
  await expect(filterChoice(filter,'')).toBeChecked();
});
test('comparación técnica: conserva tres fichas entre búsquedas y actualiza la compatibilidad',async ({page,isMobile})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  async function compare(ref,id){
    await search.fill(ref);
    const button=await inMore(catalog.locator('[data-compare-id="'+id+'"]'));
    await button.focus();
    await button.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed','true');
    await expect(button).toBeFocused();
  }
  await compare('100-100001015BOX','ryzen-7600');
  await compare('100-100000927BOX','ryzen-5600');
  await compare('i9-10900X','intel-core-i9-10900x');
  await expect(catalog.getByRole('status').filter({hasText:'3 de 3 piezas'})).toBeVisible();
  await search.fill('100-100001404WOF');
  await expect(catalog.locator('[data-compare-id="ryzen-9700x"]')).toBeDisabled();
  await search.fill('DUAL-RTX5070-O12G');
  await expect(catalog.locator('[data-compare-id="asus-5070-dual-oc"]')).toBeDisabled();
  await expect(catalog.locator('[data-compare-id="asus-5070-dual-oc"]')).toHaveAccessibleDescription(/mismo tipo/);
  const jump=catalog.getByRole('button',{name:'Ver comparación'});
  await jump.scrollIntoViewIfNeeded();
  if(isMobile)await jump.tap({timeout:5000});else await jump.click();
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  await expect(panel.getByRole('heading',{name:/Comparación técnica/})).toBeFocused();
  const table=panel.getByRole('table');
  await expect(jump).toHaveAttribute('aria-expanded','true');
  await expect(table.getByRole('columnheader')).toHaveCount(4);
  await expect(table.getByRole('row',{name:/Socket/}).getByRole('cell')).toHaveText(['AM5','AM4','LGA2066']);
  const evidence=table.getByRole('row',{name:/Con mi montaje actual/}).getByRole('cell');
  await expect(evidence.nth(0)).toContainText('En tu montaje');
  await expect(evidence.nth(1)).toContainText('sockets distintos');
  await expect(evidence.nth(2)).toContainText('Ficha informativa');
  await expect(table.getByRole('link')).toHaveCount(3);
  const viewport=panel.getByRole('region',{name:'Tabla de especificaciones'});
  if(isMobile){
    await viewport.focus();
    await expect(viewport).toBeFocused();
    expect(await viewport.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
    await viewport.press('ArrowRight');
    await expect.poll(()=>viewport.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
    const nav=panel.getByRole('group',{name:'Desplazar columnas de la comparación'});
    const right=nav.getByRole('button',{name:'Desplazar tabla a la derecha'});
    const left=nav.getByRole('button',{name:'Desplazar tabla a la izquierda'});
    const before=await viewport.evaluate(el=>el.scrollLeft);
    await right.tap();
    await expect.poll(()=>viewport.evaluate(el=>el.scrollLeft)).toBeGreaterThan(before);
    const after=await viewport.evaluate(el=>el.scrollLeft);
    await left.tap();
    await expect.poll(()=>viewport.evaluate(el=>el.scrollLeft)).toBeLessThan(after);
    expect(await table.getByRole('rowheader',{name:'Socket'}).evaluate(el=>getComputedStyle(el).position)).toBe('sticky');
    const column=nav.getByRole('combobox',{name:'Ir a una pieza'});
    await expect(column.locator('option')).toHaveText([/Ryzen 5 7600.*En mi montaje/,/Ryzen 5 5600/,/Core i9-10900X/]);
    await column.selectOption('intel-core-i9-10900x');
    await expect(column).toHaveValue('intel-core-i9-10900x');
    await expect.poll(()=>viewport.evaluate(el=>Math.abs(el.scrollWidth-el.clientWidth-el.scrollLeft))).toBeLessThan(3);
    await nav.getByRole('button',{name:'Ir a mi pieza'}).press('Enter');
    await expect(column).toHaveValue('ryzen-7600');
    await expect(table.getByRole('columnheader',{name:/Ryzen 5 7600/})).toBeFocused();
    await expect.poll(()=>viewport.evaluate(el=>el.scrollLeft)).toBeLessThan(3);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
  await expect(presetButton(page,'Gaming 1440p · AM5')).toHaveAttribute('aria-pressed','true');
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await expect(evidence.nth(0)).toContainText('sockets distintos');
  await expect(evidence.nth(1)).toContainText('En tu montaje');
  const currentHeading=table.getByRole('columnheader',{name:/Ryzen 5 5600/});
  await expect(currentHeading.getByText('En mi montaje',{exact:true})).toBeVisible();
  await expect(table.getByText('En mi montaje',{exact:true})).toHaveCount(1);
  if(isMobile){
    const find=panel.getByRole('button',{name:'Ir a mi pieza',exact:true});
    await find.press('Enter');
    await expect(currentHeading).toBeFocused();
    expect(await viewport.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
    const aligned=await viewport.evaluate(el=>{
      const active=el.querySelector('[data-current-part]').getBoundingClientRect();
      const labels=el.querySelector('thead th:first-child').getBoundingClientRect();
      return active.left>=labels.right-1&&active.right<=el.getBoundingClientRect().right+1;
    });
    expect(aligned).toBe(true);
  }
  const remove=panel.getByRole('button',{name:/Quitar de comparación: AMD Ryzen 5 5600/});
  await remove.click();
  await expect(panel.getByRole('button',{name:/Quitar de comparación: Intel Core i9-10900X/})).toBeFocused();
  await expect(table.getByRole('columnheader')).toHaveCount(3);
  await expect(table.getByText('En mi montaje',{exact:true})).toHaveCount(0);
  await expect(panel.getByRole('button',{name:'Ir a mi pieza',exact:true})).toBeHidden();
  await panel.getByRole('button',{name:'Cerrar',exact:true}).click();
  await expect(panel).toBeHidden();
  await expect(jump).toBeFocused();
  await expect(jump).toHaveAttribute('aria-expanded','false');
  await jump.press('Enter');
  await expect(table.getByRole('columnheader')).toHaveCount(3);
  await panel.getByRole('button',{name:'Vaciar comparación'}).click();
  await expect(panel).toBeHidden();
  await expect(search).toBeFocused();
  await page.reload();
  await expect(presetButton(page,'Gaming 1080p · AM4')).toHaveAttribute('aria-pressed','true');
  await expect(panel).toBeHidden();
});
test('la comparación distingue los controles de la tabla y los mantiene usables con texto ampliado',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const search=page.locator('#real-search');
  for(const [ref,id] of [['100-100001015BOX','ryzen-7600'],['100-100000927BOX','ryzen-5600']]){
    await search.fill(ref);
    await (await inMore(page.locator('[data-compare-id="'+id+'"]'))).press('Enter');
  }
  await page.locator('#real-compare-jump').press('Enter');
  const panel=page.getByRole('region',{name:/Comparación técnica/});
  await expect(panel.getByRole('heading')).toBeFocused();
  await expect(panel.locator('#real-compare-differences-label')).toHaveText('Solo diferencias');
  await expect(panel.getByRole('table')).toHaveAccessibleDescription('Comparar no cambia tu montaje.');
  const only=panel.getByRole('checkbox',{name:'Solo diferencias de especificación'});
  await only.press('Space');
  await expect(only).toBeChecked();
  await expect(only).toBeFocused();
  await expect(panel.getByRole('row',{name:/Socket/})).toBeVisible();
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await panel.evaluate(el=>{
    const tools=el.querySelector('.real-compare-tools').getBoundingClientRect();
    const header=el.querySelector('.real-compare-header').getBoundingClientRect();
    const table=el.querySelector('#real-compare-table').getBoundingClientRect();
    return header.bottom<=tools.top&&tools.bottom<=table.top&&
      document.documentElement.scrollWidth<=innerWidth&&
      [...el.querySelectorAll('.real-compare-actions button:not([hidden]), #real-compare-differences-label')].every(c=>c.offsetHeight>=44&&c.scrollWidth<=c.clientWidth+1);
  })).toBe(true);
});

test('cerrar la comparación recupera la última ficha si sigue entre los resultados',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const compare=ref=>inMore(catalog.locator('[data-compare-id="'+ref+'"]'));
  await page.locator('#real-category').selectOption('ssd');
  await search.fill('MZ-V9P1T0BW');
  await (await compare('samsung-990-pro-1tb')).press('Enter');
  await search.fill('MZ-V9P2T0BW');
  await (await compare('samsung-990-pro-2tb')).press('Enter');
  const jump=catalog.getByRole('button',{name:'Ver comparación',exact:true});
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  await jump.press('Enter');
  await expect(panel).toBeVisible();
  await search.fill('MZ-V9P2T0BW ');
  await panel.getByRole('button',{name:'Cerrar',exact:true}).press('Enter');
  const exact=await compare('samsung-990-pro-2tb');
  await expect(panel).toBeHidden();
  await expect(exact).toBeFocused();
  await expect(exact).toBeInViewport();
  await expect(search).toHaveValue('MZ-V9P2T0BW ');
  await expect(page.locator('#real-category')).toHaveValue('ssd');
  await expect(exact).toHaveAttribute('aria-pressed','true');
  await jump.press('Enter');
  await search.fill('MZ-V9P1T0BW');
  await panel.getByRole('button',{name:'Cerrar',exact:true}).press('Enter');
  await expect(exact).toHaveCount(0);
  await expect(jump).toBeFocused();
  await expect(search).toHaveValue('MZ-V9P1T0BW');
  await jump.press('Enter');
  await expect(panel.getByRole('columnheader')).toHaveCount(3);
});

test('el encabezado y el enlace de salto caben con una fuente ancha',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto(url);
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const skip=page.getByRole('link',{name:'Saltar al configurador',exact:true});
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  const fit=await page.evaluate(()=>{
    const width=document.documentElement.clientWidth;
    const elements=['.skip','#real-title','#real-builder-title'];
    return {extra:document.documentElement.scrollWidth-width,
      contains:elements.every(selector=>{
        const el=document.querySelector(selector);
        return el.getBoundingClientRect().right<=width&&el.scrollWidth<=el.clientWidth;
      })};
  });
  const diagnostic=fit.extra?await page.evaluate(()=>{
    const width=document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')].flatMap(el=>{
      const r=el.getBoundingClientRect();
      if(r.right<=width&&r.left+el.scrollWidth<=width)return [];
      if(getComputedStyle(el).overflowX!=='visible')return [];
      return [[el.id||el.className?.baseVal||el.className||el.tagName,Math.round(r.right),Math.round(r.left+el.scrollWidth)]];
    }).slice(0,12);
  }):[];
  expect(fit,JSON.stringify(diagnostic)).toEqual({extra:0,contains:true});
});

test('el texto al 200% no ensancha la página ni atrapa los controles del montaje',async ({page,isMobile})=>{
  await page.goto(url);
  const skip=page.getByRole('link',{name:'Saltar al configurador'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const storage=catalog.getByRole('button',{name:/Cambiar Almacenamiento/});
  await expect(storage).toBeVisible();
  await page.addStyleTag({content:'html {font-size:200% !important}'});
  const fit=()=>page.evaluate(()=>{
    const root=document.documentElement;
    const clipped=[...document.querySelectorAll('body *')].filter(e=>{
      // Estas filas se desplazan dentro de su propio recuadro.
      if(e.closest('.real-compare-scroll,.real-catalog-quick'))return false;
      const rect=e.getBoundingClientRect();
      return rect.right>root.clientWidth+1||(getComputedStyle(e).overflowX==='visible'&&rect.left+e.scrollWidth>root.clientWidth+1);
    }).slice(0,12).map(e=>e.id||e.className||e.tagName);
    return {extra:root.scrollWidth-root.clientWidth,clipped};
  });
  const expectFit=async()=>expect(await fit()).toEqual({extra:0,clipped:[]});
  await expectFit();
  if(isMobile){
    const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
    expect(await slots.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
    const health=await catalog.locator('#real-builder-health').boundingBox();
    const review=await catalog.getByRole('link',{name:'Revisar montaje',exact:true}).boundingBox();
    expect(health.x+health.width<=review.x || health.y+health.height<=review.y).toBe(true);
    expect(review.width).toBeGreaterThanOrEqual(44);
    expect(review.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page).toHaveURL(/#real-builder$/);
  await openCatalogFromSlot(page,storage);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const dock=catalog.getByRole('navigation',{name:'Accesos del catálogo real'});
  await expect(search).toBeFocused();
  const searchBox=await search.boundingBox(), dockBox=await dock.boundingBox();
  expect(searchBox.y).toBeGreaterThanOrEqual(dockBox.y+dockBox.height);
  await catalog.getByRole('button',{name:'Comparar pieza actual',exact:true}).press('Enter');
  await search.fill('MZ-V9P2T0BW');
  await (await cardAction(catalog,{name:/Comparar ficha: Samsung 990 PRO 2 TB/})).press('Enter');
  await catalog.getByRole('button',{name:'Ver comparación',exact:true}).press('Enter');
  await expectFit();
  const comparison=catalog.getByRole('region',{name:/Comparación técnica/});
  if(isMobile)expect(await comparison.getByRole('region',{name:'Tabla de especificaciones'}).evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  const choose=comparison.getByRole('button',{name:'Elegir esta pieza: Samsung 990 PRO 2 TB',exact:true});
  if(isMobile)await choose.tap({timeout:5000});else await choose.press('Enter');
  await expect(storage).toContainText('Samsung 990 PRO 2 TB');
  await comparison.getByRole('button',{name:'Deshacer cambio',exact:true}).press('Enter');
  await expect(storage).toContainText('Samsung 990 PRO 1 TB');
  await expect(choose).toBeFocused();
  await expectFit();
});
test('elegir y deshacer dejan visible el foco de comparación con texto al 200%',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:520});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const storage=page.getByRole('button',{name:/Cambiar Almacenamiento/});
  await openCatalogFromSlot(page,storage);
  const search=page.locator('#real-search');
  await page.locator('#real-replace-compare').press('Enter');
  await search.fill('MZ-V9P2T0BW');
  await (await inMore(page.locator('[data-compare-id="samsung-990-pro-2tb"]'))).press('Enter');
  await page.locator('#real-compare-jump').press('Enter');
  const panel=page.getByRole('region',{name:/Comparación técnica/});
  const column=panel.getByRole('columnheader',{name:/Samsung 990 PRO 2 TB/});
  const choose=column.getByRole('button',{name:/Elegir esta pieza/});
  const undo=column.getByRole('button',{name:'Deshacer cambio',exact:true});
  const table=panel.getByRole('region',{name:'Tabla de especificaciones'});
  await choose.focus();
  const left=await table.evaluate(el=>el.scrollLeft);
  const positionAction=async control=>control.evaluate(el=>{
    const bar=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
    window.scrollBy({top:el.getBoundingClientRect().top-Math.max(8,bar.bottom+12),behavior:'instant'});
  });
  const comfortablyVisible=async control=>control.evaluate(el=>{
    const bar=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
    const rect=el.getBoundingClientRect();
    const minimum=Math.min(rect.height,56,innerHeight-Math.max(8,bar.bottom+12)-8);
    return minimum>0&&rect.top>=Math.max(0,bar.bottom)&&rect.top+minimum<=innerHeight;
  });
  await positionAction(choose);
  await choose.press('Enter');
  await expect(column).toBeFocused();
  await expect.poll(()=>comfortablyVisible(column)).toBe(true);
  await expect(storage).toContainText('Samsung 990 PRO 2 TB');
  await undo.focus();
  await positionAction(undo);
  await undo.press('Enter');
  await expect(choose).toBeFocused();
  await expect.poll(()=>comfortablyVisible(choose)).toBe(true);
  await expect(storage).toContainText('Samsung 990 PRO 1 TB');
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  expect(await table.evaluate(el=>el.scrollLeft)).toBe(left);
});

test('elige y deshace desde la comparación sin perder el contexto',async ({page,isMobile})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  const storage=slots.getByRole('button',{name:/Cambiar Almacenamiento/});
  await openCatalogFromSlot(page,storage);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await catalog.locator('#real-replace-compare').click();
  await search.fill('MZ-V9P2T0BW');
  await (await cardAction(catalog,{name:/Comparar ficha: Samsung 990 PRO 2 TB/})).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  const table=panel.getByRole('table');
  const viewport=panel.getByRole('region',{name:'Tabla de especificaciones'});
  const alternative=table.getByRole('columnheader',{name:/Samsung 990 PRO 2 TB/});
  const choose=alternative.getByRole('button',{name:/Elegir esta pieza: Samsung 990 PRO 2 TB/});
  await expect(choose).toBeVisible();
  // Dos piezas caben juntas salvo en el móvil más estrecho, que conserva los botones.
  const right=panel.getByRole('button',{name:'Desplazar tabla a la derecha'});
  if(isMobile&&page.viewportSize().width<375)await right.click();
  else await expect(right).toBeHidden();
  await choose.focus();
  const scroll=await viewport.evaluate(el=>el.scrollLeft);
  await choose.press('Enter');
  await expect(storage).toContainText('Samsung 990 PRO 2 TB');
  await expect(alternative).toBeFocused();
  await expect(alternative.getByText('En mi montaje',{exact:true})).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveCount(3);
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  expect(await viewport.evaluate(el=>el.scrollLeft)).toBe(scroll);
  await alternative.getByRole('button',{name:'Deshacer cambio',exact:true}).press('Enter');
  await expect(storage).toContainText('Samsung 990 PRO 1 TB');
  await expect(choose).toBeFocused();
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  expect(await viewport.evaluate(el=>el.scrollLeft)).toBe(scroll);
  await expect(panel.getByRole('button',{name:'Deshacer cambio',exact:true})).toHaveCount(0);
  await catalog.locator('#real-replace').getByRole('button',{name:'Ver todo el catálogo'}).click();
  await expect(choose).toHaveCount(0);
});
test('la comparación no ofrece sustituir por una pieza incompatible o informativa',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const cpu=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button',{name:/Cambiar Procesador/});
  await openCatalogFromSlot(page,cpu);
  await catalog.locator('#real-compatible').selectOption('',{force:true});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('100-100000927BOX');
  await (await inMore(catalog.locator('[data-compare-id="ryzen-5600"]'))).click();
  await search.fill('i9-10900X');
  await (await inMore(catalog.locator('[data-compare-id="intel-core-i9-10900x"]'))).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const table=catalog.getByRole('region',{name:/Comparación técnica/}).getByRole('table');
  await expect(table.getByRole('columnheader',{name:/Ryzen 5 5600/})).toContainText('No se puede elegir: incompatibilidad');
  await expect(table.getByRole('columnheader',{name:/Core i9-10900X/})).toContainText('Solo ficha informativa');
  await expect(table.getByRole('row',{name:/Con mi montaje actual/})).toContainText('sockets distintos');
  await expect(table.getByRole('button',{name:/Elegir esta pieza/})).toHaveCount(0);
  await expect(cpu).toContainText('AMD Ryzen 5 7600');
});
test('desde la comparación distingue una comprobación pendiente de un bloqueo',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const gpu=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button',{name:/Cambiar Tarjeta gráfica/});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  // Fuente sin cables PCIe documentados (la del montaje inicial ya los documenta).
  await openCatalogFromSlot(page,'psu');
  await search.fill('BN343');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Power 12 M 750 W/}).click();
  await openCatalogFromSlot(page,gpu);
  await search.fill('GeForce RTX 2070 SUPER VENTUS OC');
  await (await inMore(catalog.locator('[data-compare-id="msi-rtx2070super-ventus-oc"]'))).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const table=catalog.getByRole('region',{name:/Comparación técnica/}).getByRole('table');
  const choose=table.getByRole('button',{name:/Elegir esta pieza:.*2070 SUPER/});
  await expect(choose).toHaveAccessibleDescription('Hay comprobaciones pendientes');
  await expect(table.getByRole('row',{name:/Con mi montaje actual/})).toContainText('Confirma el tipo y el número de cables PCIe independientes');
  await choose.press('Enter');
  await expect(gpu).toContainText('RTX 2070 SUPER');
  await expect(catalog.locator('#real-builder-health')).toContainText('por mirar');
});
test('la barra del catálogo devuelve el foco a la pieza que se está cambiando',anchoPropio,async ({page,isMobile})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const dock=catalog.getByRole('navigation',{name:'Accesos del catálogo real'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  const storage=slots.getByRole('button',{name:/Cambiar Almacenamiento/});
  const ram=slots.getByRole('button',{name:/Cambiar Memoria/});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const original=await slots.locator('.real-slot-model').allTextContents();
  await openCatalog(page);
  await expect(dock.getByRole('link',{name:'Volver al montaje',exact:true})).toHaveAttribute('href','#real-builder');
  await openCatalogFromSlot(page,storage);
  await search.fill('MZ-V9P2T0BW');
  const results=catalog.locator('#real-parts article').last();
  await results.scrollIntoViewIfNeeded();
  const back=dock.getByRole('link',{name:'Volver a mi pieza',exact:true});
  await expect(back).toHaveAttribute('href','#real-slot-ssd');
  // Al abrir el catálogo la página se recoloca 150 ms: nadie llega a tocar antes,
  // y el toque automático caería sobre un botón en movimiento.
  if(isMobile){await page.waitForTimeout(200);await back.tap();} else await back.press('Enter');
  await expect(page).toHaveURL(/#real-slot-ssd$/);
  await expect(storage).toBeFocused();
  await expect(storage).toBeInViewport();
  await openCatalogFromSlot(page,ram);
  await expect(back).toHaveAttribute('href','#real-slot-ram');
  await back.press('Enter');
  await expect(ram).toBeFocused();
  await openCatalogFromSlot(page,storage);
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await catalog.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  await expect(dock.getByRole('link',{name:'Volver al montaje',exact:true})).toHaveAttribute('href','#real-builder');
  expect(await slots.locator('.real-slot-model').allTextContents()).toEqual(original);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('al cambiar una pieza conserva el contexto, actualiza el montaje y permite deshacer sin perder filtros',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  const storage=slots.getByRole('button',{name:/Cambiar Almacenamiento/});
  const gpu=slots.getByRole('button',{name:/Cambiar Tarjeta gráfica/});
  const initialGpu=await gpu.innerText();
  const panel=catalog.locator('#real-replace');
  await expect(panel).toBeHidden();
  await openCatalogFromSlot(page,storage);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await expect(search).toBeFocused();
  await expect(panel).toContainText('Cambiar pieza: Almacenamiento');
  await expect(panel).toContainText('Samsung 990 PRO 1 TB');
  await expect(storage).toHaveAttribute('aria-current','true');
  await expect(panel.locator('#real-replace-reference')).toHaveText('MZ-V9P1T0BW');
  const back=panel.getByRole('link',{name:'Volver a mi PC'});
  await search.fill('MZ-V9P2T0BW');
  await back.press('Enter');
  await expect(page).toHaveURL(/#real-slot-ssd$/);
  await expect(storage).toBeFocused();
  await expect(storage).toBeInViewport();
  await openCatalogFromSlot(page,storage);
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(search).toBeFocused();
  const next=catalog.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/});
  await expect(catalog.locator('#real-parts article').first().locator('.real-candidate-badge')).toHaveText('Sin conflictos nuevos detectados');
  await next.click();
  await expect(panel.locator('#real-replace-current')).toHaveText('Samsung 990 PRO 2 TB');
  await expect(panel.locator('#real-replace-reference')).toHaveText('MZ-V9P2T0BW');
  await expect(catalog.locator('#real-parts article').first().locator('.real-candidate-badge')).toHaveText('Pieza actual');
  await expect(panel.getByRole('status')).toContainText('Pieza cambiada');
  await expect(storage).toContainText('Samsung 990 PRO 2 TB');
  expect(await gpu.innerText()).toBe(initialGpu);
  await back.click();
  await expect(page).toHaveURL(/#real-slot-ssd$/);
  await expect(storage).toBeFocused();
  await openCatalogFromSlot(page,storage);
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  const undo=panel.getByRole('button',{name:'Deshacer cambio'});
  await expect(undo).toBeVisible();
  await undo.click();
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(search).toBeFocused();
  await expect(storage).toContainText('Samsung 990 PRO 1 TB');
  await expect(panel.getByRole('status')).toContainText('Cambio deshecho');
  await expect(panel.getByRole('button',{name:'Deshacer cambio'})).toBeHidden();
  await panel.getByRole('button',{name:'Ver todo el catálogo'}).click();
  await expect(panel).toBeHidden();
  await expect(search).toHaveValue('');
  await expect(catalog.getByRole('combobox',{name:'Tipo de pieza'})).toHaveValue('');
});
test('compara la pieza actual aunque no aparezca en los resultados, sin reemplazar el montaje',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'});
  const ssd=slots.getByRole('button',{name:/Cambiar Almacenamiento/});
  await openCatalogFromSlot(page,ssd);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('MZ-V9P2T0BW');
  const grid=catalog.locator('#real-parts');
  await expect(grid.getByRole('heading',{name:'Samsung 990 PRO 1 TB',exact:true})).toHaveCount(0);
  await (await cardAction(grid,{name:/Comparar ficha: Samsung 990 PRO 2 TB/})).click();
  const current=catalog.getByRole('button',{name:'Comparar pieza actual'});
  const note=catalog.locator('#real-replace-compare-note');
  const check=current.locator('.real-current-compare-check');
  expect((await boxOf(current)).height).toBeGreaterThanOrEqual(44);
  await expect(note).toHaveClass(/visually-hidden/);
  await expect(current).toHaveAccessibleDescription('Añádela sin cambiar tu montaje.');
  await expect(check).toBeHidden();
  await current.press('Enter');
  await expect(current).toHaveAttribute('aria-pressed','true');
  await expect(current).toHaveAccessibleDescription('Incluida en la comparación.');
  await expect(check).toBeVisible();
  await expect(note).toHaveClass(/visually-hidden/);
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const compare=catalog.getByRole('region',{name:/Comparación técnica/});
  await expect(compare.getByRole('columnheader',{name:/Samsung 990 PRO 1 TB/})).toBeVisible();
  await expect(compare.getByRole('columnheader',{name:/Samsung 990 PRO 2 TB/})).toBeVisible();
  await expect(ssd).toContainText('Samsung 990 PRO 1 TB');
  await openCatalogFromSlot(page,slots.getByRole('button',{name:/Cambiar Procesador/}),'click');
  await expect(current).toHaveAttribute('aria-disabled','true');
  await expect(current).toHaveAccessibleDescription(/mismo tipo/);
  await expect(note).not.toHaveClass(/visually-hidden/);
  await expect(note).toBeVisible();
  await expect(check).toBeHidden();
  await expect(compare.getByRole('columnheader',{name:/Samsung 990 PRO 2 TB/})).toBeVisible();
  await openCatalogFromSlot(page,ssd);
  await current.press('Enter');
  await expect(current).toHaveAttribute('aria-pressed','false');
  await expect(compare.getByRole('columnheader',{name:/Samsung 990 PRO 1 TB/})).toHaveCount(0);
  await expect(compare.getByRole('columnheader',{name:/Samsung 990 PRO 2 TB/})).toBeVisible();
});
test('la pieza activa ofrece volver a sus alternativas sin cambiar el montaje',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const gpu=page.locator('#real-slot-gpu'),cpu=page.locator('#real-slot-cpu');
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  await openCatalogFromSlot(page,gpu);
  const search=page.locator('#real-search');
  await search.fill('DUAL-RTX5070-O12G');
  await page.locator('#real-replace-back').press('Enter');
  await expect(gpu).toBeFocused();
  await expect(gpu.getByText('Ver alternativas',{exact:true})).toBeVisible();
  await expect(gpu).toHaveAccessibleName(/Cambiar Tarjeta gráfica.*Ver alternativas/);
  await expect(gpu.getByText('Cambiar',{exact:true})).toBeHidden();
  await expect(cpu.getByText('Cambiar',{exact:true})).toBeVisible();
  expect(await gpu.evaluate(el=>el.scrollWidth===el.clientWidth)).toBe(true);
  await openCatalogFromSlot(page,gpu);
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('DUAL-RTX5070-O12G');
  await page.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  await expect(gpu.getByText('Cambiar',{exact:true})).toBeVisible();
  expect(await models.allTextContents()).toEqual(before);
});

test('las alternativas explican avisos y conflictos antes de elegir una gráfica',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const gpu=catalog.getByRole('button',{name:/Cambiar Tarjeta gráfica/});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  // Fuente sin cables PCIe documentados (la del montaje inicial ya los documenta).
  await openCatalogFromSlot(page,'psu','click');
  await search.fill('BN343');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Power 12 M 750 W/}).click();
  await openCatalogFromSlot(page,gpu,'click');
  await search.fill('GV-R9070GAMING OC-16GD');
  const badge=catalog.locator('#real-parts article').first().locator('.real-candidate-badge');
  await expect(badge).toHaveText('Quedan datos por comprobar');
  await showAdvancedFilters(catalog);
  await filterChoice(catalog.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true}),'').check();
  await search.fill('TUF-RTX4090-O24G-GAMING');
  await expect(badge).toHaveText('Introduce un conflicto');
  await expect(gpu).toContainText('RTX 5070');
  await catalog.getByRole('button',{name:'Ver todo el catálogo'}).click();
  await expect(gpu).not.toHaveAttribute('aria-current','true');
  await expect(catalog.locator('.real-candidate-badge:visible:not([data-level=current])')).toHaveCount(0);
});
test('el resumen abre alternativas de una pieza sin cambiar el montaje',async ({page})=>{
  await page.goto(url+'/#real-build-title');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const gpu='ASUS Dual GeForce RTX 5070 12 GB OC';
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await openCatalog(page);
  await search.fill('filtro viejo');
  await openSummary(page);
  const summary=page.locator('#real-summary');
  const row=summary.getByRole('listitem').filter({hasText:gpu});
  await expect(row).toContainText('DUAL-RTX5070-O12G');
  await expect(row.getByRole('link',{name:/Ficha oficial/})).toHaveAttribute('href',/^https:\/\/www\.asus\.com\//);
  await row.getByRole('button',{name:'Buscar alternativas para Tarjeta gráfica'}).press('Enter');
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(catalog.locator('#real-replace-title')).toHaveText('Cambiar pieza: Tarjeta gráfica');
  await expect(catalog.getByRole('button',{name:'Quitar filtro Compatibilidad: Sin conflictos (con avisos)'})).toBeVisible();
  await expect(catalog.locator('#real-parts article').first()).toContainText('Tarjeta gráfica');
  await expect(summary).toContainText(gpu);
  await expect(presetButton(page,'Gaming 1440p · AM5')).toHaveAttribute('aria-pressed','true');
});
test('el configurador distingue el grosor nominal de 240 mm en una A4-H2O',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await search.fill('A4 H2OX5 BLACK');
  await catalog.getByRole('button',{name:/Elegir Lian Li A4-H2O X5/}).click();
  await search.fill('MLX-D24M-A25SZ-RW');
  await expect(catalog.getByRole('button',{name:/Elegir Cooler Master MasterLiquid Atmos II 240 blanca/})).toHaveAccessibleDescription(/1,5 mm de margen calculado.*tornillos/);
  await search.fill('RL-KN240-B1');
  await expect(catalog.getByRole('button',{name:/Elegir NZXT Kraken 240 negra/})).toHaveAccessibleDescription(/56 mm frente a 55 mm/);
});

test('las NZXT H5 distinguen revisiones y explican dónde cabe el radiador',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('CC-H51FB-01');
  await catalog.getByRole('button',{name:/Elegir NZXT H5 Flow negra \(2022\)/}).click();
  await search.fill('ACFRE00135A');
  const aio=catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 280/});
  await expect(aio).toHaveAccessibleDescription(/frontal.*68 mm frente a 45 mm/);
  await search.fill('CC-H52FW-R1');
  await catalog.getByRole('button',{name:/Elegir NZXT H5 Flow RGB blanca \(2024\)/}).click();
  await search.fill('ACFRE00135A');
  await expect(aio).toHaveAccessibleDescription(/posición frontal.*superior.*68 mm frente a 55 mm/);
});

test('la comparación de cajas muestra el grosor publicado y no inventa el que falta',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  for(const [ref,id] of [['CC-H51FB-01','nzxt-h5-flow-2022-black'],['CC-H52FW-R1','nzxt-h5-flow-rgb-2024-white'],['CM-H72FW-01','nzxt-h7-flow-2024-white']]){
    await search.fill(ref);
    await (await inMore(catalog.locator('[data-compare-id="'+id+'"]'))).click();
  }
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  const table=panel.getByRole('table');
  await expect(table.getByRole('row',{name:/Límites y condiciones · posición frontal/}).getByRole('cell')).toHaveText([/45 mm/,'No documentado','No documentado']);
  const limits=table.getByRole('row',{name:/Límites y condiciones · posición superior/});
  await expect(limits.getByRole('cell')).toHaveText(['No documentado',/55 mm.*RAM/,/280 mm nominales.*57 mm/]);
  await panel.getByRole('checkbox',{name:'Solo diferencias de especificación'}).check();
  await expect(limits).toBeVisible();
  await expect(table.getByRole('link')).toHaveCount(3);
});

test('la H5 RGB+ de 2026 no toma prestado el hueco superior de la H5 base',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('CC-H53FB-P1');
  await catalog.getByRole('button',{name:/Elegir NZXT H5 RGB\+ negra \(2026\)/}).click();
  await search.fill('ACFRE00134A');
  await expect(catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 240/})).toHaveAccessibleDescription(/lateral.*38 mm frente a 30 mm/);
  await search.fill('RL-KN240-B1');
  await expect(catalog.getByRole('button',{name:/Elegir NZXT Kraken 240 negra/})).toHaveAccessibleDescription(/posición lateral\./);
  await search.fill('CC-H53FB-01');
  await catalog.getByRole('button',{name:/Elegir NZXT H5 negra \(2026\)/}).click();
  await search.fill('RL-KN240-B1');
  await expect(catalog.getByRole('button',{name:/Elegir NZXT Kraken 240 negra/})).toHaveAccessibleDescription(/posición superior, lateral/);
});

test('la caja Mood descarta un radiador nominalmente válido por el grosor de conjunto',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await search.fill('FD-C-MOD1N-02');
  await catalog.getByRole('button',{name:/Elegir Fractal Design Mood negra/}).click();
  await search.fill('ACFRE00135A');
  const tooThick=catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 280/});
  await expect(tooThick).toHaveAccessibleDescription(/68 mm frente a 67 mm/);
  await search.fill('ACFRE00134A');
  const usable=catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 240/});
  await expect(usable).toHaveAccessibleDescription(/1 mm de margen nominal/);
});

test('los disipadores muestran un ajuste pendiente si la RAM supera su altura de serie',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('NH-L12Sx77');
  await catalog.getByRole('button',{name:/Elegir Noctua NH-L12Sx77/}).click();
  await search.fill('CMT32GX5M2B6000Z30');
  const tall=catalog.getByRole('button',{name:/Elegir Corsair DOMINATOR PLATINUM RGB/});
  await expect(tall).toHaveAccessibleDescription(/56 mm.*encima.*93 mm/);
  await tall.click();
  await expect(page.locator('#real-checks')).toContainText('Altura resultante: 93 mm');
  await search.fill('CMK32GX5M2B6000Z30');
  await catalog.getByRole('button',{name:/Elegir Corsair VENGEANCE 32 GB DDR5-6000 CL30/}).click();
  await expect(page.locator('#real-checks')).not.toContainText('Altura resultante: 93 mm');
});

test('en una placa de dos ranuras el filtro de RAM esconde kits de cuatro módulos',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const before=await slots.allTextContents();
  await catalog.getByRole('combobox',{name:'Tipo de pieza'}).selectOption('ram');
  const modules=catalog.locator('#real-ram-modules-filter');
  await showAdvancedFilters(catalog);
  await search.fill('KF556C40BBK4-128');
  const four=catalog.getByRole('button',{name:/Elegir Kingston FURY Beast 128 GB DDR5-5600/});
  await expect(four).toBeVisible();
  await expect(filterChoice(modules,'board')).toHaveAccessibleName('Hasta las ranuras de mi placa (2)');
  await filterChoice(modules,'board').check();
  await expect(four).toHaveCount(0);
  await search.fill('AX5U6000C3032G-CLARBK');
  const one=catalog.getByRole('button',{name:/Elegir ADATA XPG LANCER RGB Black 32 GB/});
  await expect(one).toBeVisible();
  await filterChoice(modules,'2').check();
  await expect(one).toHaveCount(0);
  expect(await slots.allTextContents()).toEqual(before);
});

test('las fichas XPG de 32 GB se distinguen por altura y número de módulos',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  // La tarjeta muestra los módulos y la altura queda en «Ver todos los detalles».
  for(const [ref,modules,height] of [['AX5U6000C3016G-DTLABRBK','2','40 mm'],['AX5U6000C3032G-CLARBK','1','43,56 mm']]){
    await search.fill(ref);
    const card=catalog.locator('#real-parts article').first();
    await expect(card.locator('dt',{hasText:/^Módulos$/}).locator('xpath=following-sibling::dd[1]')).toHaveText(modules);
    await card.getByText('Ver todos los detalles',{exact:true}).click();
    await expect(card.locator('dt',{hasText:'Altura del módulo'}).locator('xpath=following-sibling::dd[1]')).toHaveText(height);
  }
});

test('el filtro de RAM usa el hueco de serie sin modificar el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('NH-L12Sx77');
  await catalog.getByRole('button',{name:/Elegir Noctua NH-L12Sx77/}).click();
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const before=await slots.allTextContents();
  await search.fill('');
  const category=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  await category.selectOption('ram');
  const ddr=catalog.locator('#real-ram-generation-filter');
  const capacity=catalog.locator('#real-ram-capacity-filter');
  const height=catalog.getByRole('spinbutton',{name:'Altura máxima de la RAM (mm)'});
  await showAdvancedFilters(catalog);
  await filterChoice(ddr,'DDR5').check();
  await filterChoice(capacity,'32').check();
  await catalog.getByRole('button',{name:'Usar el límite de serie de la refrigeración: 44 mm',exact:true}).click();
  await expect(height).toHaveValue('44');
  await search.fill('KF560C36BBEK2-32');
  await expect(catalog.getByRole('button',{name:/Elegir Kingston FURY Beast 32 GB DDR5-6000/})).toBeVisible();
  await height.fill('34');
  await expect(catalog.getByRole('button',{name:/Elegir Kingston FURY Beast 32 GB DDR5-6000/})).toHaveCount(0);
  expect(await slots.allTextContents()).toEqual(before);
  await category.selectOption('gpu');
  await expect(height).toBeHidden();
  await category.selectOption('ram');
  await expect(height).toHaveValue('');
  await expect(filterChoice(ddr,'')).toBeChecked();
});

test('el configurador comprueba la holgura de los kits Kingston por referencia',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('KF560C36BBEK2-32');
  await catalog.getByRole('button',{name:/Elegir Kingston FURY Beast 32 GB DDR5-6000/}).click();
  await search.fill('NH-D15 G2');
  await catalog.getByRole('button',{name:'Elegir Noctua NH-D15 G2 para el montaje real',exact:true}).click();
  await expect(page.locator('#real-checks')).toContainText(/34,9 mm.*retirar el ventilador frontal/);
  await search.fill('NH-L12Sx77');
  await catalog.getByRole('button',{name:/Elegir Noctua NH-L12Sx77/}).click();
  await expect(page.locator('#real-checks')).not.toContainText(/retirar el ventilador frontal|Confirma la altura de los módulos RAM/);
});

test('la MSI B760I avisa del puerto compartido solo con un M.2 SATA',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('MPG B760I EDGE WIFI DDR4');
  await catalog.getByRole('button',{name:'Elegir MSI MPG B760I EDGE WIFI DDR4 para el montaje real',exact:true}).click();
  await search.fill('MZ-N6E500BW');
  await catalog.getByRole('button',{name:/Elegir Samsung 860 EVO M.2 500 GB/}).click();
  await expect(page.locator('#real-checks')).toContainText('desactiva el puerto SATA8');
  await search.fill('MZ-V9P1T0BW');
  await catalog.getByRole('button',{name:/Elegir Samsung 990 PRO 1 TB/}).click();
  await expect(page.locator('#real-checks')).not.toContainText('SATA8');
});
test('el filtro de placas toma CPU, RAM y caja sin sustituir el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const initial=await slots.allTextContents();
  const category=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const socket=catalog.locator('#real-board-socket-filter');
  const memory=catalog.locator('#real-board-memory-filter');
  const form=catalog.locator('#real-board-form-filter');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await showAdvancedFilters(catalog);
  await expect(socket).toBeHidden();
  await category.selectOption('board');
  await catalog.getByRole('button',{name:'Usar procesador, RAM y caja de mi PC'}).click();
  await expect(filterChoice(socket,'AM5')).toBeChecked();
  await expect(filterChoice(memory,'DDR5')).toBeChecked();
  await expect(filterChoice(form,'case')).toBeChecked();
  await expect(filterChoice(socket,'AM5')).toBeFocused();
  await search.fill('PRO B650M-A WIFI');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await catalog.getByRole('button',{name:/Quitar filtro Formato de placa/}).click();
  await expect(catalog.getByRole('button',{name:/Elegir MSI PRO B650M-A WIFI/})).toBeVisible();
  await expect(filterChoice(memory,'DDR5')).toBeChecked();
  await category.selectOption('ssd');
  await category.selectOption('board');
  await expect(filterChoice(socket,'')).toBeChecked();
  await expect(filterChoice(memory,'')).toBeChecked();
  expect(await slots.allTextContents()).toEqual(initial);
});
test('la comparación Mini-ITX separa el número de SSD del módulo Wi-Fi',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('B650I AX rev 1.2');
  await (await cardAction(catalog,{name:'Comparar ficha: Gigabyte B650I AX (rev. 1.2)',exact:true})).click();
  await search.fill('MPG B850I EDGE TI WIFI');
  await (await cardAction(catalog,{name:'Comparar ficha: MSI MPG B850I EDGE TI WIFI',exact:true})).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  await expect(catalog.getByRole('row',{name:/Ranuras para SSD NVMe documentadas/}).getByRole('cell')).toHaveText(['1','2']);
  await expect(catalog.getByRole('row',{name:/Wi-Fi integrado documentado/}).getByRole('cell')).toHaveText(['Wi-Fi 6E','Wi-Fi 7']);
});
test('las variantes IS-55 se distinguen en una caja con límite de 55 mm',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await search.fill('A4 H2OX5 BLACK');
  await catalog.getByRole('button',{name:/Elegir Lian Li A4-H2O X5/}).click();
  await search.fill('IS-55 ARGB');
  await catalog.getByRole('button',{name:'Elegir ID-COOLING IS-55 ARGB para el montaje real',exact:true}).click();
  await openReview(page,'clearances');
  const clearance=page.locator('#real-clearance-list');
  await expect(clearance).toContainText('55 mm de pieza · 55 mm de límite');
  await closeModal(page);
  await search.fill('IS-55 BLACK');
  await catalog.getByRole('button',{name:'Elegir ID-COOLING IS-55 BLACK para el montaje real',exact:true}).click();
  await expect(clearance).toContainText('Supera el límite en 2 mm');
});
test('los filtros de refrigeración usan la altura de la caja y separan los radiadores',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const initial=await slots.allTextContents();
  const category=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const kind=catalog.locator('#real-cooling-kind-filter');
  const height=catalog.getByRole('spinbutton',{name:'Altura máxima de serie (mm)'});
  const size=catalog.locator('#real-radiator-size-filter');
  await showAdvancedFilters(catalog);
  await expect(kind).toBeHidden();
  await category.selectOption('cooler');
  await catalog.getByRole('button',{name:'Usar el límite de altura de mi caja: 155 mm'}).click();
  await expect(filterChoice(kind,'air')).toBeChecked();
  await expect(height).toHaveValue('155');
  await expect(height).toBeFocused();
  await search.fill('BK043');
  await expect(catalog.getByRole('button',{name:/Elegir be quiet! Pure Rock Pro 3 LX/})).toBeVisible();
  await search.fill('NH-U12A chromax.black');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await filterChoice(kind,'liquid').check();
  await expect(height).toBeHidden();
  await filterChoice(size,'280').check();
  await search.fill('ACFRE00135A');
  await expect(catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 280 negra/})).toBeVisible();
  await filterChoice(size,'240').check();
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await filterChoice(kind,'air').check();
  await expect(height).toHaveValue('');
  await expect(size).toBeHidden();
  await category.selectOption('case');
  await category.selectOption('cooler');
  await expect(filterChoice(kind,'')).toBeChecked();
  expect(await slots.allTextContents()).toEqual(initial);
});
test('el montaje compacto distingue un disipador al límite de otro demasiado alto',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await openReview(page,'clearances');
  await closeModal(page);
  await search.fill('BK043');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Rock Pro 3 LX/}).click();
  const clearance=page.locator('#real-clearance-list');
  await expect(clearance).toContainText('155 mm de pieza · 155 mm de límite');
  await expect(clearance).toContainText('Sin margen nominal');
  await search.fill('NH-U12A chromax.black');
  await catalog.getByRole('button',{name:/Elegir Noctua NH-U12A chromax.black/}).click();
  await expect(clearance).toContainText('Supera el límite en 3 mm');
  await expect(page.locator('#real-checks')).toContainText('La refrigeración supera la altura admitida');
});
test('el kit Flare X5 GH2 muestra la restricción Intel solo para su referencia',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('Z890 AORUS ELITE WIFI7');
  await catalog.getByRole('button',{name:'Elegir Gigabyte Z890 AORUS ELITE WIFI7 para el montaje real',exact:true}).click();
  await search.fill('F5-6000J3038F16GH2-FX5');
  const gh2=catalog.getByRole('button',{name:/Elegir G.Skill Flare X5.*GH2/});
  await expect(gh2).toHaveAccessibleDescription(/G.Skill declara.*serie 800/);
  await search.fill('F5-6000J3238F16GX2-FX5');
  await expect(catalog.getByRole('button',{name:/Elegir G.Skill Flare X5.*CL32/})).not.toHaveAccessibleDescription(/serie 800/);
});

test('el filtro puede copiar el límite nominal de la caja sin sustituir el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const type=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const length=catalog.getByRole('spinbutton',{name:'Longitud máxima de la gráfica (mm)'});
  const cable=catalog.locator('#real-gpu-connector-filter');
  const apply=catalog.getByRole('button',{name:/Usar el límite nominal de mi caja/});
  await expect(apply).toBeHidden();
  await type.selectOption('gpu');
  await filterChoice(cable,'8-pin').check();
  await expect(apply).toContainText('368 mm');
  await apply.press('Enter');
  await expect(length).toHaveValue('368');
  await expect(length).toBeFocused();
  await expect(filterChoice(cable,'8-pin')).toBeChecked();
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await expect(apply).toContainText('360 mm');
  await expect(length).toHaveValue('368');
  await apply.click();
  await expect(length).toHaveValue('360');
  await expect(presetButton(page,'Gaming 1080p · AM4')).toHaveAttribute('aria-pressed','true');
  await type.selectOption('ssd');
  await expect(apply).toBeHidden();
});
test('filtra gráficas por medida exacta y cable sin cambiar el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const type=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const length=catalog.getByRole('spinbutton',{name:'Longitud máxima de la gráfica (mm)'});
  const cable=catalog.locator('#real-gpu-connector-filter');
  const cards=catalog.locator('#real-parts article');
  const chips=catalog.getByRole('list',{name:'Filtros activos'});
  await expect(length).toBeHidden();
  await type.selectOption('gpu');
  await search.fill('GV-N1656OC-4GD');
  await length.fill('170');
  await expect(cards).toHaveCount(2);
  await filterChoice(cable,'none').check();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('rev. 1.0');
  await length.fill('152.9');
  await expect(cards).toHaveCount(0);
  await chips.getByRole('button',{name:/Quitar filtro Longitud máxima/}).press('Enter');
  await expect(filterChoice(cable,'none')).toBeChecked();
  await expect(cards.first()).toContainText('rev. 1.0');
  await type.selectOption('ssd');
  await expect(cable).toBeHidden();
  await expect(chips.getByRole('button',{name:/Quitar filtro Conector/})).toHaveCount(0);
  await type.selectOption('gpu');
  await expect(filterChoice(cable,'')).toBeChecked();
  await expect(length).toHaveValue('');
  await expect(presetButton(page,'Gaming 1440p · AM5')).toHaveAttribute('aria-pressed','true');
});

test('la categoría de alternativas no se quita como un filtro normal',anchoPropio,async ({page,isMobile})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.locator('#real-build-slots .real-slot-model');
  const original=await slots.allTextContents();
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const chips=catalog.getByRole('list',{name:'Filtros activos'});
  const typeChip=chips.getByRole('button',{name:/Quitar filtro Tipo/});
  const panel=catalog.locator('#real-replace');
  await openCatalogFromSlot(page,'ssd');
  await expect(typeChip).toHaveCount(0);
  await search.fill('MZ-V9P2T0BW');
  await catalog.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).press('Enter');
  expect(await slots.allTextContents()).not.toEqual(original);
  const queryChip=chips.getByRole('button',{name:/Quitar filtro Búsqueda/});
  if(isMobile)await queryChip.tap();else await queryChip.press('Enter');
  await expect(search).toHaveValue('');
  await expect(panel).toBeVisible();
  await expect(chips.getByRole('button',{name:/Quitar filtro Compatibilidad/})).toBeFocused();
  await panel.getByRole('button',{name:'Deshacer cambio',exact:true}).press('Enter');
  expect(await slots.allTextContents()).toEqual(original);
  await panel.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  await expect(panel).toBeHidden();
  await catalog.getByRole('combobox',{name:'Tipo de pieza',exact:true}).selectOption('ssd');
  // A 320 px el tipo solo se lee en su desplegable; con otro filtro, también debajo.
  await expect(typeChip).toBeHidden();
  await search.fill('990 PRO');
  await expect(typeChip).toBeVisible();
  await typeChip.press('Enter');
  await expect(typeChip).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('los filtros activos se quitan de uno en uno sin cambiar el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const type=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const brand=catalog.getByRole('combobox',{name:'Marca'});
  const chips=catalog.getByRole('list',{name:'Filtros activos'});
  await type.selectOption('ssd');
  const storage=catalog.locator('#real-storage-filter');
  await filterChoice(storage,'nvme-2230').check();
  await brand.selectOption('Samsung');
  await search.fill('Kingston NV3');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await expect(chips.getByRole('button')).toHaveCount(4);
  await chips.getByRole('button',{name:'Quitar filtro Marca: Samsung'}).press('Enter');
  await expect(chips.getByRole('button',{name:/Quitar filtro Interfaz/})).toBeFocused();
  await expect(search).toHaveValue('Kingston NV3');
  await expect(filterChoice(storage,'nvme-2230')).toBeChecked();
  await expect(catalog.locator('#real-parts article').first()).toContainText('Kingston NV3');
  await chips.getByRole('button',{name:/Quitar filtro Tipo/}).press('Enter');
  await expect(type).toHaveValue('');
  await expect(storage).toBeHidden();
  await expect(chips.getByRole('button')).toHaveCount(1);
  const queryChip=chips.getByRole('button',{name:'Quitar filtro Búsqueda: Kingston NV3'});
  await expect(queryChip).toBeFocused();
  await queryChip.press('Enter');
  await expect(chips).toBeHidden();
  await expect(search).toBeFocused();
  await expect(presetButton(page,'Gaming 1440p · AM5')).toHaveAttribute('aria-pressed','true');
  await search.fill('x'.repeat(160));
  const fits=await chips.evaluate(el=>el.scrollWidth<=el.clientWidth+1);
  expect(fits).toBeTruthy();
});

test('el estado sin resultados amplía solo la compatibilidad o la búsqueda',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await applyPreset(page,'Gaming 1440p · AM5','click');
  await showAdvancedFilters(catalog);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const filter=catalog.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true});
  const results=catalog.locator('#real-results');
  const current=page.locator('#real-summary');
  // Fuente sin cables PCIe documentados: la gráfica queda con un aviso, no con un conflicto.
  await search.fill('BN343');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Power 12 M 750 W/}).click();
  const original=await current.textContent();
  await search.fill('GV-R9070GAMING OC-16GD');
  await filterChoice(filter,'strict').check();
  await expect(results).toContainText('Una ficha no tiene conflictos detectados');
  await catalog.getByRole('button',{name:'Mostrar fichas con avisos',exact:true}).click();
  await expect(filterChoice(filter,'warn')).toBeChecked();
  await expect(results).toBeFocused();
  await expect(search).toHaveValue('GV-R9070GAMING OC-16GD');
  await expect(catalog.locator('#real-parts article')).toHaveCount(1);
  await search.fill('TUF-RTX4090-O24G-GAMING');
  await catalog.getByRole('button',{name:'Ver también fichas excluidas',exact:true}).click();
  await expect(filterChoice(filter,'')).toBeChecked();
  await expect(catalog.locator('#real-parts article').first()).toContainText(/no tiene todos|longitud|fuente/i);
  await filterChoice(filter,'warn').check();
  await search.fill('xyz-no-existe-prueba');
  await catalog.getByRole('button',{name:'Borrar solo la búsqueda',exact:true}).click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(filterChoice(filter,'warn')).toBeChecked();
  await expect(current).toHaveText(original);
});
test('el mensaje sin resultados distingue la explicación de los botones con texto ampliado',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const search=page.locator('#real-search');
  const results=page.locator('.real-results-bar');
  await search.fill('referencia-que-no-existe-piezaclave');
  await expect(results).toHaveAttribute('data-empty','');
  await expect(results.locator('.real-empty-title')).toHaveText('No hay modelos que coincidan.');
  await expect(results.locator('.real-empty-detail')).toContainText('sin quitar los filtros');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await results.evaluate(el=>{
    const title=el.querySelector('.real-empty-title').getBoundingClientRect();
    const detail=el.querySelector('.real-empty-detail').getBoundingClientRect();
    const action=el.querySelector('#real-empty-action');
    return title.bottom<=detail.top&&detail.bottom<=action.getBoundingClientRect().top&&
      action.offsetHeight>=44&&action.scrollWidth<=action.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth;
  })).toBe(true);
  await results.getByRole('button',{name:'Borrar solo la búsqueda',exact:true}).press('Enter');
  await expect(search).toBeFocused();
  await expect(results).not.toHaveAttribute('data-empty','');
  await expect(results.getByRole('status')).toContainText('modelos documentados');
  await expect(results.locator('.real-empty-title')).toHaveCount(0);
});

test('sin resultados al buscar una referencia propone quitar solo el filtro que la excluye',anchoPropio,async ({page,isMobile})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const ssd=catalog.locator('#real-slot-ssd');
  const search=catalog.locator('#real-search');
  const brand=catalog.getByRole('combobox',{name:'Marca',exact:true});
  const era=catalog.getByRole('combobox',{name:'Año de lanzamiento',exact:true});
  const compat=catalog.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true});
  const results=catalog.locator('#real-results');
  const model=ssd.locator('.real-slot-model');
  const original=await model.innerText();
  await openCatalogFromSlot(page,ssd);
  await showAdvancedFilters(catalog);
  await search.fill('MZ-V9P2T0BW');
  await era.selectOption('2020-2022');
  await brand.selectOption('Western Digital');
  await expect(results).toContainText('Quitar el filtro de marca');
  const removeBrand=catalog.getByRole('button',{name:'Quitar solo el filtro de marca',exact:true});
  if(isMobile)await removeBrand.tap(); else await removeBrand.press('Enter');
  await expect(results).toBeFocused();
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(brand).toHaveValue('');
  await expect(era).toHaveValue('2020-2022');
  await expect(filterChoice(compat,'warn')).toBeChecked();
  await expect(catalog.getByRole('heading',{name:'Samsung 990 PRO 2 TB',exact:true})).toBeVisible();
  await brand.selectOption('Samsung');
  await era.selectOption('2023-2026');
  await catalog.getByRole('button',{name:'Quitar solo el filtro de año',exact:true}).press('Enter');
  await expect(results).toBeFocused();
  await expect(brand).toHaveValue('Samsung');
  await expect(era).toHaveValue('');
  await expect(catalog.getByRole('heading',{name:'Samsung 990 PRO 2 TB',exact:true})).toBeVisible();
  await search.fill('referencia-que-no-existe-piezaclave');
  await expect(catalog.getByRole('button',{name:'Borrar solo la búsqueda',exact:true})).toBeVisible();
  await expect(model).toHaveText(original);
  await expect(ssd).toHaveAttribute('aria-current','true');
  await expect(ssd.getByText('Ver alternativas',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('el filtro flexible conserva avisos sin mostrar incompatibilidades',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const filter=catalog.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true});
  const cards=catalog.locator('#real-parts article');
  const filterStatus=catalog.locator('#real-compat-filter-status');
  // Fuente sin cables PCIe documentados: la gráfica queda con un aviso, no con un conflicto.
  await search.fill('BN343');
  await catalog.getByRole('button',{name:/Elegir be quiet! Pure Power 12 M 750 W/}).click();
  await search.fill('GV-R9070GAMING OC-16GD');
  await filterChoice(filter,'warn').check();
  await expect(cards).toHaveCount(1);
  await expect(filterStatus).toHaveText('1 ficha con avisos');
  await expect(filter).toHaveAccessibleDescription(/ocultan fichas informativas y piezas con conflictos.*comprobaciones pendientes/);
  await expect(cards.first()).toContainText('cables PCIe independientes');
  await filterChoice(filter,'strict').check();
  await expect(cards).toHaveCount(0);
  await filterChoice(filter,'warn').check();
  await search.fill('TUF-RTX4090-O24G-GAMING');
  await expect(cards).toHaveCount(0);
  await expect(filterStatus).toHaveText('1 ficha oculta');
  await search.fill('no-existe-9y7x2');
  await expect(filterStatus).toBeHidden();
  await catalog.getByRole('button',{name:'Limpiar filtros'}).click();
  await expect(filterChoice(filter,'')).toBeChecked();
  await expect(page.locator('#real-slot-psu')).toContainText('Pure Power 12 M 750 W');
});
test('filtra NVMe 2242 sin confundirlo con 2230 y revisa el soporte por placa',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const category=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await category.selectOption('ssd');
  await filterChoice(catalog.locator('#real-storage-filter'),'nvme-2242').check();
  await search.fill('MP600');
  await expect(catalog.locator('#real-parts article')).toHaveCount(3);
  const drive=catalog.getByRole('button',{name:/Elegir Corsair MP600 MICRO R2 2 TB/});
  await expect(drive).toHaveAccessibleDescription(/no admite el formato/);
  await drive.click();
  const status=page.locator('#real-checks');
  await expect(status).toContainText('La placa no admite el formato');
  await category.selectOption('board');
  await search.fill('ROG STRIX B650E-I GAMING WIFI');
  await catalog.getByRole('button',{name:/Elegir ASUS ROG STRIX B650E-I/}).click();
  // La placa admite el SSD; solo puede quedar el aviso genérico de BIOS que documenta ASUS.
  await expect(status).not.toContainText('La placa no admite el formato');
  await expect(status).not.toHaveAttribute('data-level','issue');
});
test('deshacer una carga guardada recupera las piezas anteriores sin perder el contexto',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const saved=page.locator('#real-saved');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX');
  await catalog.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto de prueba');
  await saved.getByRole('button',{name:'Guardar copia',exact:true}).press('Enter');
  const load=saved.getByRole('button',{name:'Cargar montaje real: Compacto de prueba'});
  const undo=saved.getByRole('button',{name:'Deshacer carga',exact:true});
  await load.press('Enter');
  await expect(undo).toHaveCount(0);
  await applyPreset(page,'Gaming 1080p · AM4');
  await search.fill('MZ-V9P2T0BW');
  await catalog.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).press('Enter');
  const old=await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'));
  const compare=await cardAction(catalog,{name:/Comparar ficha: Samsung 990 PRO 2 TB/});
  await compare.press('Enter');
  await load.press('Enter');
  await expect(undo).toBeVisible();
  await expect(load).toBeFocused();
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(compare).toHaveAttribute('aria-pressed','true');
  await load.press('Enter');
  await expect(undo).toBeVisible();
  await undo.press('Enter');
  await expect(load).toBeFocused();
  await expect(undo).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'))).toBe(old);
  await load.press('Enter');
  await expect(undo).toBeVisible();
  await catalog.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).press('Enter');
  await expect(undo).toHaveCount(0);
  await expect(compare).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});

test('las fichas guardadas identifican la caja, las piezas principales y el montaje en uso',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const saved=page.locator('#real-saved');
  const rows=saved.getByRole('list',{name:'Montajes guardados'});
  const mini=presetButton(page,'Compacto · Mini-ITX');
  await usePreset(page,mini,'press');
  await catalog.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  const name=saved.getByRole('textbox',{name:'Nombre del montaje'});
  await name.fill('Equipo de prueba en formato compacto');
  await saved.getByRole('button',{name:'Guardar copia',exact:true}).press('Enter');
  const card=rows.getByRole('listitem').filter({hasText:'Equipo de prueba en formato compacto'});
  const active=card.getByText('En uso',{exact:true});
  await expect(active).toBeVisible();
  await expect(card).toContainText('Ryzen 5 7600');
  await expect(card).toContainText('RTX 5070');
  await expect(card).toContainText('MasterBox NR200');
  await applyPreset(page,'Gaming 1440p · AM5');
  await expect(active).toBeHidden();
  const load=card.getByRole('button',{name:'Cargar montaje real: Equipo de prueba en formato compacto'});
  await load.press('Enter');
  await expect(active).toBeVisible();
  await expect(load).toBeFocused();
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await page.reload();
  await catalog.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  await expect(active).toBeVisible();
});

test('las tarjetas guardadas separan cargar y comparar de las opciones de la copia',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.locator('#real-saved-jump').press('Enter');
  const label='Mi torre del salón';
  await page.locator('#real-saved-name').fill(label);
  await page.locator('#real-saved-form button').press('Enter');
  const row=page.locator('#real-saved-list li').filter({hasText:label});
  const use=row.getByRole('group',{name:'Usar el montaje',exact:true});
  const manage=row.getByRole('group',{name:'Gestionar la copia',exact:true});
  const load=use.getByRole('button',{name:'Cargar montaje real: '+label});
  await expect(use.getByRole('button',{name:'Comparar con mi montaje actual: '+label})).toBeVisible();
  await expect(manage.getByRole('button',{name:'Renombrar montaje: '+label})).toBeVisible();
  await applyPreset(page,'Compacto · Mini-ITX');
  await expect(row).toHaveAttribute('data-current','false');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await row.evaluate(el=>{
    const use=el.querySelector('.real-saved-use').getBoundingClientRect();
    const manage=el.querySelector('.real-saved-manage').getBoundingClientRect();
    return use.bottom<=manage.top&&document.documentElement.scrollWidth<=innerWidth&&
      [...el.querySelectorAll('.saved-build-controls button:not([hidden])')].every(c=>c.offsetHeight>=44&&c.scrollWidth<=c.clientWidth+1);
  })).toBe(true);
  await load.press('Enter');
  await expect(row).toHaveAttribute('data-current','true');
  await expect(load).toBeFocused();
});

test('las copias guardadas indican cuántas piezas cambiarían antes de cargarlas',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:590});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const saved=page.locator('#real-saved');
  const name=saved.getByRole('textbox',{name:'Nombre del montaje'});
  const save=saved.getByRole('button',{name:'Guardar copia',exact:true});
  await catalog.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  await name.fill('Mi torre');await save.press('Enter');
  const tower=saved.locator('li[data-build-name="Mi torre"]');
  await expect(tower.getByText('En uso',{exact:true})).toBeVisible();
  await expect(tower.getByText(/piezas? distintas?/)).toHaveCount(0);
  await applyPreset(page,'Compacto · Mini-ITX');
  await expect(tower.getByText('5 piezas distintas',{exact:true})).toBeVisible();
  const load=tower.getByRole('button',{name:'Cargar montaje real: Mi torre'});
  await expect(load).toHaveAccessibleDescription('5 piezas distintas');
  await load.press('Enter');
  await expect(tower.getByText('En uso',{exact:true})).toBeVisible();
  await expect(load).toHaveAccessibleDescription('En uso');
  await closeModal(page);
  await showAdvancedFilters(catalog);
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill('MZ-V9P2T0BW');
  await catalog.getByRole('button',{name:/Elegir Samsung 990 PRO 2 TB/}).press('Enter');
  await openReview(page,'saved');
  await expect(tower.getByText('1 pieza distinta',{exact:true})).toBeVisible();
  await expect(load).toHaveAccessibleDescription('1 pieza distinta');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
  await page.reload();
  await catalog.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  await expect(tower.getByText('1 pieza distinta',{exact:true})).toBeVisible();
});

test('consulta las ocho referencias de una copia sin cargarla',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const saved=page.locator('#real-saved');
  const name=saved.getByRole('textbox',{name:'Nombre del montaje'});
  const save=saved.getByRole('button',{name:'Guardar copia',exact:true});
  await applyPreset(page,'Compacto · Mini-ITX');
  await catalog.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  await name.fill('Copia para consultar');await save.press('Enter');
  await applyPreset(page,'Gaming 1080p · AM4');
  const current=catalog.locator('#real-build-slots .real-slot');
  const before=await current.allTextContents();
  const card=saved.locator('li[data-build-name="Copia para consultar"]');
  const expand=card.locator('summary');
  await expect(expand).toHaveAccessibleName('Ver las 8 piezas de Copia para consultar');
  await expect(card.getByRole('link')).toHaveCount(0);
  await expand.press('Enter');
  await expect(card.getByRole('link')).toHaveCount(8);
  await expand.press('Tab');
  await expect(card.getByRole('link').first()).toBeFocused();
  const exact=realProducts.find(p=>p.id==='msi-mpg-b650i-edge-wifi');
  const board=card.getByRole('link',{name:/Ficha oficial de MSI.*B650I/});
  await expect(board).toHaveAttribute('href',exact.source);
  await expect(board).toHaveAttribute('target','_blank');
  expect(await current.allTextContents()).toEqual(before);
  await name.fill('Otra copia');await save.press('Enter');
  await expect(card.getByRole('link')).toHaveCount(8);
  await expect(saved.locator('li[data-build-name="Otra copia"]').getByRole('link')).toHaveCount(0);
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await expand.press('Space');
  await expect(card.getByRole('link')).toHaveCount(0);
  await expect(expand).toBeFocused();
});

test('los selectores A y B y el botón invertir se recorren juntos con teclado',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto(url+'/#real-builder');
  await applyPreset(page,'Compacto · Mini-ITX');
  await page.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  const saved=page.locator('#real-saved');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto para la sala');
  await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  await applyPreset(page,'Gaming 1080p · AM4');
  await saved.getByRole('button',{name:/^Comparar con mi montaje actual/}).first().press('Enter');
  const group=page.getByRole('group',{name:'Montajes que se comparan'});
  const a=group.getByRole('combobox',{name:'Montaje A (base)',exact:true}), b=group.getByRole('combobox',{name:'Montaje B',exact:true}), swap=group.getByRole('button',{name:'Invertir A y B',exact:true});
  await a.selectOption('current');
  await b.selectOption('saved:compacto para la sala');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await a.press('Tab');
  await expect(b).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(swap).toBeFocused();
  const first=await a.boundingBox(), second=await b.boundingBox(), button=await swap.boundingBox();
  expect(first.y+first.height).toBeLessThan(second.y);
  expect(second.y+second.height).toBeLessThan(button.y);
  for(const size of [first,second,button])expect(size.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Enter');
  await expect(a).toHaveValue('saved:compacto para la sala');
  await expect(b).toHaveValue('current');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});
test('la comparación de montajes apila las tarjetas de pieza cuando falta ancho',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto(url+'/#real-builder');
  await applyPreset(page,'Compacto · Mini-ITX');
  await page.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  const saved=page.locator('#real-saved');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto para la sala');
  await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  await applyPreset(page,'Gaming 1080p · AM4');
  await saved.getByRole('button',{name:/^Comparar con mi montaje actual/}).first().press('Enter');
  const diff=page.locator('#real-build-difference');
  await diff.getByRole('combobox',{name:'Montaje A (base)'}).selectOption('saved:compacto para la sala');
  await diff.getByRole('combobox',{name:'Montaje B',exact:true}).selectOption('current');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const box=diff.getByRole('heading',{name:'Caja',exact:true}).locator('..');
  const a=box.locator('[data-side=A]'), b=box.locator('[data-side=B]');
  await expect(a).toContainText('A · Compacto para la sala');
  await expect(a.locator('dd small')).toHaveText('MCB-NR200-KNNN-S00');
  await expect(b).toContainText('B · Montaje actual');
  await expect(b.locator('dd small')).toHaveText('MCB-Q300L-KANN-S00');
  const first=await a.boundingBox(), second=await b.boundingBox();
  expect(first.y+first.height).toBeLessThan(second.y);
  expect(first.width).toBe(second.width);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  const models=await page.locator('#real-build-slots .real-slot-model').allTextContents();
  await diff.getByRole('button',{name:'Invertir A y B',exact:true}).press('Enter');
  await expect(a.locator('dd small')).toHaveText('MCB-Q300L-KANN-S00');
  await expect(b.locator('dd small')).toHaveText('MCB-NR200-KNNN-S00');
  expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(models);
});
for(const [width,scale] of [[320,100],[390,200],[1280,100],[1440,100],[1440,200]]){
  test(`resultado y acción de comparar montajes a ${width}px, ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto(url+'/#real-builder');
    if(scale===200) await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const saved=page.locator('#real-saved');
    await applyPreset(page,'Compacto · Mini-ITX');
    await openReview(page,'saved');
    await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto');
    await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
    await applyPreset(page,'Gaming 1080p · AM4');
    const before=await page.locator('#real-build-slots .real-slot-model').allTextContents();
    await saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'}).press('Enter');
    const diff=page.locator('#real-build-difference');
    const result=diff.locator('#real-diff-summary'), swap=diff.locator('#real-diff-swap');
    await expect(result).toContainText('7 de 8');
    await expect(diff.locator('#real-diff-checks')).toBeVisible();
    const [a,b]=await Promise.all([result.boundingBox(),swap.boundingBox()]);
    expect(b.height).toBeGreaterThanOrEqual(44);
    if(width>=1280&&scale===100){
      expect(Math.abs(a.y+a.height/2-b.y-b.height/2)).toBeLessThan(3);
      expect(b.x).toBeGreaterThanOrEqual(a.x+a.width);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
    await diff.locator('#real-diff-target').press('Tab');
    await expect(swap).toBeFocused();
    await swap.press('Enter');
    await expect(result).toContainText('7 de 8');
    await expect(diff.locator('#real-diff-base')).toHaveValue('saved:compacto');
    expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(before);
  });
}

for(const [width,scale,stack] of [[320,100,true],[390,200,true],[1280,100,false],[1440,100,false],[1440,200,null]]){
  test(`avisos de los montajes alineados a ${width}px, ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto(url+'/#real-builder');
    if(scale===200) await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const saved=page.locator('#real-saved');
    const search=page.locator('#real-search');
    await applyPreset(page,'Compacto · Mini-ITX');
    await search.fill(pendingGpu.query);
    await page.getByRole('button',{name:pendingGpu.choose}).press('Enter');
    await openReview(page,'saved');
    await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto');
    await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
    await applyPreset(page,'Gaming 1080p · AM4');
    const before=await page.locator('#real-build-slots .real-slot-model').allTextContents();
    await saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'}).press('Enter');
    const [a,b]=await page.locator('#real-diff-checks > details').all();
    await expect(a).toContainText('A · Montaje actual: Sin incidencias');
    await expect(b).toContainText('B · Compacto: 1 aviso pendiente');
    const [ra,rb]=await Promise.all([a.boundingBox(),b.boundingBox()]);
    if(stack===true){expect(rb.y).toBeGreaterThanOrEqual(ra.y+ra.height);expect(rb.x).toBe(ra.x);}
    else if(stack===false){expect(ra.y).toBe(rb.y);expect(rb.x).toBeGreaterThanOrEqual(ra.x+ra.width);}
    await a.locator('summary').press('Tab');
    await expect(b.locator('summary')).toBeFocused();
    expect((await boxOf(b.locator('summary'))).height).toBeGreaterThanOrEqual(44);
    await b.locator('summary').press('Enter');
    await expect(b.getByRole('heading',{name:'Avisos pendientes'})).toBeVisible();
    await expect(a).not.toHaveAttribute('open');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
    expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(before);
  });
}

test('compara montajes guardados sin cambiar la selección actual',async ({page})=>{
  await page.goto(url+'/#real-build-title');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const am4=presetButton(page,'Gaming 1080p · AM4');
  await usePreset(page,mini,'click');
  await openCatalog(page);
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill(pendingGpu.query);
  await catalog.getByRole('button',{name:pendingGpu.choose}).click();
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  await expect(diff).toBeHidden();
  await openReview(page,'saved');
  async function save(label){
    await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill(label);
    await saved.getByRole('button',{name:'Guardar copia'}).click();
  }
  await save('PC compacto');
  await usePreset(page,am4,'click');
  await save('Equipo AM4');
  await saved.getByRole('button',{name:/^Comparar con mi montaje actual/}).first().click();
  const a=diff.getByRole('combobox',{name:'Montaje A (base)'});
  const b=diff.getByRole('combobox',{name:'Montaje B',exact:true});
  await a.selectOption('saved:pc compacto');
  await b.selectOption('saved:equipo am4');
  await expect(diff.locator('#real-diff-summary')).toContainText('7 de 8');
  await expect(diff.getByRole('list',{name:'Piezas que cambian'}).getByRole('listitem')).toHaveCount(7);
  const jumps=diff.getByRole('group',{name:'Ir a una pieza que cambia'});
  await expect(jumps.getByRole('button')).toHaveCount(7);
  await expect(jumps.getByRole('button',{name:'Caja',exact:true})).toBeVisible();
  await jumps.getByRole('button',{name:'Caja',exact:true}).press('Enter');
  const box=diff.getByRole('heading',{name:'Caja',exact:true});
  await expect(box).toBeFocused();
  await expect(box.locator('..')).toContainText('A · PC compacto');
  await expect(box.locator('..')).toContainText('B · Equipo AM4');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await expect(diff.locator('#real-diff-checks')).toContainText('A · PC compacto: 1 aviso pendiente');
  await expect(am4).toHaveAttribute('aria-pressed','true');
  await a.selectOption('current');
  await expect(diff.locator('#real-diff-summary')).toHaveText('No cambia ninguna pieza.');
  await expect(jumps).toBeHidden();
  await usePreset(page,mini,'click');
  await expect(diff.locator('#real-diff-summary')).toContainText('7 de 8');
  await expect(mini).toHaveAttribute('aria-pressed','true');
  const longName='P'.repeat(40);
  await save(longName);
  await a.selectOption('saved:'+longName.toLowerCase());
  await expect(diff.getByRole('heading',{name:'Caja',exact:true}).locator('..')).toContainText(longName);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await page.reload();
  await expect(mini).toHaveAttribute('aria-pressed','true');
  await openReview(page,'saved');
  await saved.getByRole('button',{name:/^Comparar con mi montaje actual/}).first().click();
  await expect(diff.getByRole('combobox',{name:'Montaje B',exact:true}).getByRole('option')).toHaveCount(4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
});
test('la comparación presenta primero las comprobaciones sin cargar ninguna configuración',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const tower=presetButton(page,'Gaming 1080p · AM4');
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  await usePreset(page,mini,'press');
  await openCatalog(page);
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill(pendingGpu.query);
  await catalog.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await openReview(page,'saved');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto');
  await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  await usePreset(page,tower,'press');
  await saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'}).press('Enter');
  const checks=diff.locator('#real-diff-checks');
  const next=diff.getByRole('group',{name:'Ir a una pieza que cambia'});
  const [resultsBox,nextBox]=await Promise.all([checks.boundingBox(),next.boundingBox()]);
  expect(resultsBox.y+resultsBox.height).toBeLessThan(nextBox.y);
  const a=checks.locator('summary').nth(0), b=checks.locator('summary').nth(1);
  await expect(diff.getByRole('heading',{name:'Comprobaciones por montaje',exact:true})).toBeVisible();
  await expect(a).toHaveText('A · Montaje actual: Sin incidencias');
  await expect(b).toHaveText('B · Compacto: 1 aviso pendiente');
  await expect(b.locator('.real-diff-check-outcome')).toHaveAttribute('data-level','warning');
  await diff.getByRole('button',{name:'Invertir A y B',exact:true}).focus();
  await page.keyboard.press('Tab');
  await expect(a).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(b).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(checks.locator('details').nth(1)).toHaveAttribute('open','');
  await expect(tower).toHaveAttribute('aria-pressed','true');
  await expect(saved.locator('#real-saved-undo')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('la comparación distingue incompatibilidades y avisos pendientes de cada montaje',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  await applyPreset(page,'Compacto · Mini-ITX');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill(pendingGpu.query);
  await catalog.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await openReview(page,'saved');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto');
  await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  await search.fill('100-100000927BOX');
  await catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).press('Enter');
  await saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'}).press('Enter');
  const checks=diff.locator('#real-diff-checks details');
  const a=checks.nth(0), b=checks.nth(1);
  await a.locator('summary').press('Enter');
  await b.locator('summary').press('Enter');
  await expect(a.locator('.real-diff-check-outcome')).toHaveAttribute('data-level','issue');
  await expect(a.locator('.real-diff-check-outcome')).toHaveText('1 incompatibilidad · 1 aviso pendiente');
  const issueList=a.getByRole('list',{name:'Incompatibilidades',exact:true});
  await expect(issueList).toContainText('El procesador y la placa usan sockets distintos.');
  await expect(a.getByRole('list',{name:'Avisos pendientes',exact:true})).toBeVisible();
  await expect(b.getByRole('heading',{name:'Incompatibilidades',exact:true})).toHaveCount(0);
  await expect(b.getByRole('list',{name:'Avisos pendientes',exact:true}).getByRole('listitem')).toHaveCount(1);
  const titleOrder=await a.getByRole('heading',{level:5}).allTextContents();
  expect(titleOrder).toEqual(['Incompatibilidades','Avisos pendientes']);
  await diff.getByRole('button',{name:'Invertir A y B',exact:true}).press('Enter');
  await expect(b.getByRole('list',{name:'Incompatibilidades',exact:true})).toBeVisible();
  await expect(a.getByRole('list',{name:'Avisos pendientes',exact:true})).toBeVisible();
  await expect(page.locator('#real-builder-health')).toHaveAttribute('data-level','issue');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('cambiar un montaje conserva abiertas solo las comprobaciones del que permanece',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const tower=presetButton(page,'Gaming 1080p · AM4');
  async function save(label){
    await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill(label);
    await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  }
  await usePreset(page,mini,'press');
  await openReview(page,'saved');
  await save('Compacto');
  await usePreset(page,tower,'press');
  await save('Torre');
  await saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'}).press('Enter');
  const a=diff.locator('#real-diff-checks details').nth(0);
  const b=diff.locator('#real-diff-checks details').nth(1);
  const chooseB=diff.getByRole('combobox',{name:'Montaje B',exact:true});
  await a.locator('summary').press('Enter');
  await b.locator('summary').press('Enter');
  await chooseB.selectOption('saved:torre');
  await expect(a).toHaveAttribute('open','');
  await expect(b).not.toHaveAttribute('open','');
  await expect(b.locator('summary')).toContainText('B · Torre');
  await chooseB.selectOption('saved:compacto');
  await expect(b).not.toHaveAttribute('open','');
  await usePreset(page,mini,'press');
  await expect(a).toHaveAttribute('open','');
  await expect(a.getByText('Todo encaja')).toBeVisible();
  await diff.getByRole('button',{name:'Invertir A y B',exact:true}).press('Enter');
  await expect(a).not.toHaveAttribute('open','');
  await expect(b).toHaveAttribute('open','');
  await expect(b.locator('summary')).toContainText('B · Montaje actual');
  await expect(mini).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('invertir los montajes cambia los lados sin aplicar piezas',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const tower=presetButton(page,'Gaming 1080p · AM4');
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  await usePreset(page,mini,'press');
  await openReview(page,'saved');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto');
  await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  await usePreset(page,tower,'press');
  await saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'}).press('Enter');
  const swap=diff.getByRole('button',{name:'Invertir A y B',exact:true});
  const base=diff.locator('#real-diff-base'), target=diff.locator('#real-diff-target');
  for(const select of [base,target]){
    await expect(select.locator('optgroup')).toHaveAttribute('label','Montajes guardados');
    await expect(select.locator('optgroup option')).toHaveText('Compacto');
    await expect(select.locator(':scope > option')).toHaveText('Actual');
  }
  const cpu=diff.locator('#real-diff-part-cpu').locator('..');
  await expect(swap).toBeEnabled();
  await expect(cpu).toContainText('A · Montaje actual');
  await expect(cpu).toContainText('B · Compacto');
  await diff.locator('#real-diff-checks details').nth(1).locator('summary').press('Enter');
  await swap.press('Enter');
  await expect(swap).toBeFocused();
  await expect(base).toHaveValue('saved:compacto');
  await expect(target).toHaveValue('current');
  await expect(cpu).toContainText('A · Compacto');
  await expect(cpu).toContainText('B · Montaje actual');
  await expect(diff.locator('#real-diff-checks details').nth(0)).toHaveAttribute('open','');
  await expect(diff.locator('#real-diff-swap-status')).toContainText('A: Compacto. B: Montaje actual.');
  await expect(tower).toHaveAttribute('aria-pressed','true');
  await expect(saved.locator('#real-saved-undo')).toBeHidden();
  await swap.press('Enter');
  await expect(base).toHaveValue('current');
  await expect(target).toHaveValue('saved:compacto');
  await target.selectOption('current');
  await expect(swap).toBeDisabled();
  await expect(diff.locator('#real-diff-summary')).toHaveText('No cambia ninguna pieza.');
  await expect(diff.getByRole('button',{name:'Volver a la copia guardada'})).toHaveText('Copia guardada');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('elegir otras copias al comparar no toca el montaje y se vuelve a la copia de la que se salió',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const tower=presetButton(page,'Gaming 1080p · AM4');
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  const name=saved.getByRole('textbox',{name:'Nombre del montaje'});
  const save=saved.getByRole('button',{name:'Guardar copia'});
  await usePreset(page,mini,'press');
  await openReview(page,'saved');
  await name.fill('Compacto');
  await save.press('Enter');
  await usePreset(page,tower,'press');
  await name.fill('Torre');
  await save.press('Enter');
  const entry=saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto',exact:true});
  await entry.press('Enter');
  await diff.locator('#real-diff-base').selectOption('saved:torre');
  await diff.locator('#real-diff-target').selectOption('saved:compacto');
  const back=diff.getByRole('button',{name:'Volver a la copia guardada',exact:true});
  await expect(back).toBeVisible();
  await expect(back).toHaveText('Copia guardada');
  await expect(diff.getByText('No cambia tu montaje.',{exact:true})).toBeVisible();
  const before=await catalog.locator('#real-build-slots .real-slot-model').allTextContents();
  expect(before).toHaveLength(8);
  await back.press('Enter');
  expect(await catalog.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(before);
  await expect(entry).toBeFocused();
  await expect.poll(()=>entry.evaluate(el=>{
    const bar=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
    const rect=el.getBoundingClientRect();
    return rect.top>=Math.max(0,bar.bottom)&&rect.bottom<=innerHeight;
  })).toBe(true);
  await entry.press('Enter');
  await expect(diff.locator('#real-build-difference-title')).toBeFocused();
  await expect(diff.locator('#real-diff-base')).toHaveValue('current');
  await expect(diff.locator('#real-diff-target')).toHaveValue('saved:compacto');
  await expect(diff.locator('#real-diff-summary')).toContainText('7 de 8');
  await expect(tower).toHaveAttribute('aria-pressed','true');
  await expect(saved.locator('#real-saved-undo')).toBeHidden();
});

test('los saltos de comparar montajes dejan sus títulos debajo de la barra fija',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const tower=presetButton(page,'Gaming 1080p · AM4');
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  const compareTitle=diff.locator('#real-build-difference-title');
  await usePreset(page,mini,'press');
  await openReview(page,'saved');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Compacto');
  await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  await usePreset(page,tower,'press');
  const compare=saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'});
  const belowDock=async target=>target.evaluate(el=>{
    // Con una ventana abierta, la barra que puede tapar el destino es la de su título.
    const bar=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
    const rect=el.getBoundingClientRect();
    return rect.top>=Math.max(0,bar.bottom)&&rect.bottom<=innerHeight;
  });
  await compare.press('Enter');
  await expect(compareTitle).toBeFocused();
  await expect.poll(()=>belowDock(compareTitle)).toBe(true);
  await diff.getByRole('group',{name:'Ir a una pieza que cambia'}).getByRole('button',{name:'Procesador',exact:true}).press('Enter');
  const cpu=diff.getByRole('heading',{name:'Procesador',exact:true});
  await expect(cpu).toBeFocused();
  await expect.poll(()=>belowDock(cpu)).toBe(true);
  await diff.getByRole('button',{name:'Volver a la copia guardada'}).press('Enter');
  await expect(compare).toBeFocused();
  await expect(tower).toHaveAttribute('aria-pressed','true');
  await expect(diff.locator('#real-diff-base')).toHaveValue('current');
  await expect(diff.locator('#real-diff-target')).toHaveValue('saved:compacto');
});

test('compara la copia elegida directamente y vuelve a su tarjeta sin cargarla',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto(url+'/#real-builder');
  const saved=page.locator('#real-saved');
  const diff=page.locator('#real-build-difference');
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const am4=presetButton(page,'Gaming 1080p · AM4');
  await usePreset(page,mini,'click');
  await openReview(page,'saved');
  async function save(label){
    await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill(label);
    await saved.getByRole('button',{name:'Guardar copia'}).press('Enter');
  }
  await save('Compacto');
  await usePreset(page,am4,'click');
  await save('Torre');
  const compact=saved.getByRole('button',{name:'Comparar con mi montaje actual: Compacto'});
  const tower=saved.getByRole('button',{name:'Comparar con mi montaje actual: Torre'});
  await compact.press('Enter');
  await expect(diff.locator('summary').first()).toBeFocused();
  await expect(diff.locator('#real-diff-base')).toHaveValue('current');
  await expect(diff.locator('#real-diff-target')).toHaveValue('saved:compacto');
  await expect(diff.locator('#real-diff-summary')).toContainText('7 de 8');
  await expect(am4).toHaveAttribute('aria-pressed','true');
  await expect(saved.locator('#real-saved-undo')).toBeHidden();
  const back=diff.getByRole('button',{name:'Volver a la copia guardada'});
  await back.press('Enter');
  await expect(compact).toBeFocused();
  await tower.press('Enter');
  await expect(diff.locator('#real-diff-target')).toHaveValue('saved:torre');
  await expect(diff.locator('#real-diff-summary')).toHaveText('No cambia ninguna pieza.');
  await back.press('Enter');
  await expect(tower).toBeFocused();
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});
test('guarda dos montajes reales, copia uno sin cargarlo y recupera ambos',async ({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
  await page.goto(url+'/#catalogo-real');
  const mini=presetButton(page,'Compacto · Mini-ITX');
  const am4=presetButton(page,'Gaming 1080p · AM4');
  await usePreset(page,mini,'click');
  const panel=page.locator('#real-saved');
  const name=panel.getByRole('textbox',{name:'Nombre del montaje'});
  // En el diseño C la cabecera plegable (con el recuento) queda oculta: se abre desde «Mis montajes».
  const toggle=panel.locator('#real-saved-title');
  const open=()=>openReview(page,'saved');
  async function save(label){
    await name.fill(label);
    await panel.getByRole('button',{name:'Guardar copia'}).click();
  }
  await expect(toggle).toContainText('0 de '+savedBuildLimit);
  const before=await page.locator('#real-build-slots .real-slot-model').allTextContents();
  await open();
  await expect(name).toHaveAccessibleDescription('Copias en este navegador.');
  await save('PC compacto');
  await expect(toggle).toContainText('1 de '+savedBuildLimit);
  expect(await page.locator('#real-build-slots .real-slot-model').allTextContents()).toEqual(before);
  await usePreset(page,am4,'click');
  await save('Equipo AM4');
  await save('pc compacto');
  await expect(panel.getByRole('status')).toContainText('Ya existe un montaje real');
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await panel.getByRole('button',{name:'Copiar enlace de montaje real: PC compacto'}).click();
  const savedLink=panel.getByRole('textbox',{name:'Enlace al montaje guardado'});
  await expect(savedLink).toBeFocused();
  await expect(savedLink).toHaveValue(/coolermaster-nr200-black/);
  await expect(page.locator('#real-output')).not.toHaveAttribute('open','');
  await expect(panel.getByRole('status')).toContainText('Copia el enlace seleccionado.');
  await expect(am4).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await open();
  await panel.getByRole('button',{name:'Cargar montaje real: PC compacto'}).click();
  await expect(mini).toHaveAttribute('aria-pressed','true');
  const deletion=page.waitForEvent('dialog').then(dialog=>dialog.accept());
  await Promise.all([deletion,panel.getByRole('button',{name:'Eliminar montaje real: Equipo AM4'}).click()]);
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await expect(mini).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#saved-build-list li')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
});
test('los accesos a guardar y exportar abren su ventana y devuelven el foco con texto ampliado',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  async function checkLinks(){
    for(const [start,title,content,back] of [
      ['#real-saved-jump','Mis montajes','#real-saved-name','#real-saved .real-saved-return'],
      ['#real-output-jump','Compartir','#real-output','#real-output a[href="#real-output-jump"]']
    ]){
      const link=page.locator(start);
      await link.press('Enter');
      await expect(page.locator('#dc-modal-title')).toHaveText(title);
      await expect(modalClose(page)).toBeFocused();
      const first=page.locator(content).first();
      await expect.poll(()=>first.evaluate(el=>{
        const bar=document.querySelector('#dc-modal-bar').getBoundingClientRect();
        const rect=el.getBoundingClientRect();
        // Empieza bajo la barra fija; en 320 px con texto al 200% puede no caber entero.
        return rect.top>=bar.bottom&&rect.top<innerHeight;
      })).toBe(true);
      await page.locator(back).press('Enter');
      await expect(modalBackdrop(page)).toBeHidden();
      await expect(link).toBeFocused();
      await expect(link).toBeInViewport();
    }
  }
  await checkLinks();
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await checkLinks();
  expect(await models.allTextContents()).toEqual(original);
});

test('mis montajes enlaza directamente al selector de archivos sin cambiar piezas',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:590});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await page.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  const shortcut=page.getByRole('link',{name:'Recuperar desde un archivo',exact:true});
  await expect(shortcut).toBeVisible();
  await shortcut.press('Enter');
  const choose=page.getByRole('button',{name:'Abrir archivo de montaje',exact:true});
  // El acceso cambia la ventana a «Compartir» con el foco en el selector de archivos.
  await expect(page.locator('#dc-modal-title')).toHaveText('Compartir');
  await expect(choose).toBeFocused();
  await expect.poll(()=>choose.evaluate(el=>{
    const bar=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
    const rect=el.getBoundingClientRect();
    return rect.top>=Math.max(0,bar.bottom)&&rect.bottom<=innerHeight;
  })).toBe(true);
  const dialog=page.waitForEvent('filechooser');
  await choose.press('Enter');
  await (await dialog).setFiles({
    name:'compacto.json',mimeType:'application/json',buffer:Buffer.from(serializeRealBuildFile(fixedBuilds.sff))
  });
  const preview=page.getByRole('region',{name:'Revisa las piezas del archivo'});
  await expect(preview).toContainText('Cambiarían 5 de 8 piezas');
  await preview.getByRole('button',{name:'Cancelar',exact:true}).press('Enter');
  await expect(choose).toBeFocused();
  expect(await slots.allTextContents()).toEqual(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('el regreso desde un archivo solo aparece si se partió de mis montajes',async ({page},testInfo)=>{
  if(testInfo.project.name==='movil-estrecho')await page.setViewportSize({width:320,height:590});
  await page.goto(url+'/#real-builder');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  const output=page.locator('#real-output');
  const back=output.getByRole('link',{name:'Volver a mis montajes',exact:true});
  await page.getByRole('link',{name:'Compartir',exact:true}).press('Enter');
  await expect(output).toHaveAttribute('open','');
  await expect(back).toBeHidden();
  await closeModal(page);
  await page.getByRole('link',{name:'Guardar',exact:true}).press('Enter');
  const shortcut=page.getByRole('link',{name:'Recuperar desde un archivo',exact:true});
  await shortcut.press('Enter');
  await expect(back).toBeVisible();
  await back.press('Enter');
  await expect(page.locator('#dc-modal-title')).toHaveText('Mis montajes');
  await expect(shortcut).toBeFocused();
  await expect.poll(()=>shortcut.evaluate(el=>{
    const bar=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
    const rect=el.getBoundingClientRect();
    return rect.top>=Math.max(0,bar.bottom)&&rect.bottom<=innerHeight;
  })).toBe(true);
  await expect(back).toBeHidden();
  expect(await slots.allTextContents()).toEqual(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('los accesos a comprobaciones abren la revisión con el foco en la ventana y las comprobaciones a la vista',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  const heading=page.locator('#real-build-title');
  for(const start of ['.real-builder-check','.real-dock-review']){
    // Ir a la misma dirección con el mismo fragmento no recarga: se cierra la ventana anterior.
    await closeModal(page);
    if(start==='.real-dock-review')await openCatalog(page);
    await page.locator(start).press('Enter');
    await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
    // En la pestaña de compatibilidad el título propio queda oculto: el foco va a «Cerrar»
    // y lo primero que se ve bajo la barra de la ventana son las comprobaciones.
    await expect(heading).toBeHidden();
    await expect(modalClose(page)).toBeFocused();
    await expect.poll(()=>page.locator('#real-checks').evaluate(el=>{
      const dock=(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect();
      const bounds=el.getBoundingClientRect();
      return bounds.top>=Math.max(0,dock.bottom)&&bounds.top<innerHeight;
    })).toBe(true);
    expect(await models.allTextContents()).toEqual(original);
  }
});

test('la revisión abierta con texto ampliado desde la carga deja las comprobaciones a la vista',async ({page})=>{
  // Antes se probaba el enlace directo #real-build-title; en el diseño C la revisión
  // solo se abre en ventana desde sus accesos, así que se aplica el texto ampliado desde la carga.
  await page.route(url+'/',async route=>{
    const response=await route.fetch();
    const html=(await response.text()).replace('</head>','<style>html {font-size:200% !important} body {font-family:monospace !important}</style></head>');
    await route.fulfill({response,body:html});
  });
  await page.goto(url+'/');
  await expect(page.locator('#real-dock-state')).not.toHaveText('');
  await openReview(page,'compat');
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  const checks=page.locator('#real-checks');
  await expect.poll(()=>checks.evaluate(el=>{
    const bar=document.querySelector('#dc-modal-bar').getBoundingClientRect();
    const bounds=el.getBoundingClientRect();
    return bounds.top>=bar.bottom&&bounds.top<innerHeight;
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('.real-builder-check')).toBeFocused();
});

test('cerrar las comprobaciones devuelve al acceso desde el que se abrieron',async ({page})=>{
  // En el diseño C el enlace «Volver a mi montaje / al catálogo» de la cabecera de la
  // revisión queda oculto: se vuelve cerrando la ventana, que devuelve el foco al acceso.
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const open=page.getByRole('link',{name:'Revisar montaje',exact:true});
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  await open.press('Enter');
  await expect(modalClose(page)).toBeFocused();
  await expect(page.locator('#real-review-return')).toBeHidden();
  await modalClose(page).press('Enter');
  await expect(modalBackdrop(page)).toBeHidden();
  await expect(open).toBeFocused();
  await expect(open).toBeInViewport();
  expect(await models.allTextContents()).toEqual(original);
  await openCatalog(page);
  const fromCatalog=page.getByRole('link',{name:'Revisar el montaje',exact:true});
  await fromCatalog.press('Enter');
  await expect(modalClose(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(fromCatalog).toBeFocused();
});

test('renombra una copia sin cambiar piezas y mantiene comparación, detalles y deshacer',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const panel=page.locator('#real-saved'), diff=page.locator('#real-build-difference');
  const models=page.locator('#real-build-slots .real-slot-model');
  const original=await models.allTextContents();
  await openReview(page,'saved');
  const saveName=panel.getByRole('textbox',{name:'Nombre del montaje'});
  async function save(name){
    await saveName.fill(name);
    await panel.getByRole('button',{name:'Guardar copia'}).press('Enter');
  }
  await save('Torre');
  await applyPreset(page,'Compacto · Mini-ITX','click');
  const compact=await models.allTextContents();
  expect(compact).not.toEqual(original);
  await save('Compacto');
  await panel.getByRole('button',{name:'Cargar montaje real: Torre',exact:true}).press('Enter');
  expect(await models.allTextContents()).toEqual(original);
  await panel.getByRole('button',{name:'Comparar con mi montaje actual: Torre',exact:true}).press('Enter');
  await diff.getByRole('button',{name:'Volver a la copia guardada',exact:true}).press('Enter');
  const rename=panel.getByRole('button',{name:'Renombrar montaje: Torre',exact:true});
  await panel.getByLabel('Ver las 8 piezas de Torre',{exact:true}).press('Enter');
  await rename.press('Enter');
  const dialog=page.getByRole('dialog',{name:'Renombrar montaje',exact:true}), field=dialog.getByRole('textbox',{name:'Nuevo nombre',exact:true});
  const submit=dialog.getByRole('button',{name:'Guardar nombre',exact:true});
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Torre');
  await field.fill('  compacto ');
  await submit.press('Enter');
  await expect(dialog.getByRole('status')).toContainText('Ya existe');
  await expect(field).toHaveAttribute('aria-invalid','true');
  await field.fill('   ');
  await submit.press('Enter');
  await expect(dialog.getByRole('status')).toContainText('Escribe un nombre');
  await field.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(rename).toBeFocused();

  await rename.press('Enter');
  await field.fill('  Torre   azul ');
  await submit.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(panel.getByRole('button',{name:'Renombrar montaje: Torre azul',exact:true})).toBeFocused();
  await expect(panel.getByRole('status')).toContainText('Montaje renombrado: Torre azul');
  await expect(panel.getByLabel('Ver las 8 piezas de Torre azul',{exact:true})).toHaveAttribute('aria-label','Ver las 8 piezas de Torre azul');
  await expect(panel.locator('.saved-build-row').filter({hasText:'Torre azul'}).locator('.real-saved-parts')).toHaveAttribute('open','');
  await expect(diff.locator('#real-diff-target')).toHaveValue('saved:torre azul');
  await diff.getByRole('button',{name:'Volver a la copia guardada',exact:true}).press('Enter');
  await expect(panel.getByRole('button',{name:'Comparar con mi montaje actual: Torre azul',exact:true})).toBeFocused();
  expect(await models.allTextContents()).toEqual(original);
  await panel.getByRole('button',{name:'Deshacer carga',exact:true}).press('Enter');
  expect(await models.allTextContents()).toEqual(compact);
  await page.reload();
  await openReview(page,'saved');
  await expect(panel.getByRole('button',{name:'Renombrar montaje: Torre',exact:true})).toHaveCount(0);
  await panel.getByRole('button',{name:'Cargar montaje real: Torre azul',exact:true}).press('Enter');
  expect(await models.allTextContents()).toEqual(original);
});

test('la caja Define Mini C muestra las condiciones de montaje superior',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('FD-CA-DEF-MINI-C-BK-TG');
  await catalog.getByRole('button',{name:/Elegir Fractal Design Define Mini C Tempered Glass/}).click();
  await search.fill('ACFRE00134A');
  await catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 240/}).click();
  await expect(page.locator('#real-checks')).toContainText('superior: hasta 40 mm de altura para componentes en la placa');
});
test('elige un AIO solo por posiciones de radiador y conserva el aviso de holgura',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('ACFRE00136A');
  const big=catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 360 negra/});
  await expect(big).toHaveAccessibleDescription(/no admite un radiador de 360 mm nominales/);
  await search.fill('ACFRE00134A');
  const small=catalog.getByRole('button',{name:/Elegir ARCTIC Liquid Freezer III 240 negra/});
  await expect(small).toHaveAccessibleDescription(/240 mm nominales: posición frontal/);
  await small.click();
  const output=page.locator('#real-checks');
  await expect(output).toContainText('Confirma el espacio de radiador y ventiladores');
  await expect(output).not.toContainText('Incompatibilidades detectadas');
  await openReview(page,'clearances');
  await expect(page.locator('#real-clearance-list')).toContainText('Para AIO, consulta las posiciones de radiador');
});
test('la comparación de fuentes distingue terminales de cables PCIe independientes',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('RX-67XTYJFDV');
  await catalog.getByRole('button',{name:/Elegir XFX Speedster SWFT 309 Radeon RX 6700 XT/}).click();
  await search.fill('CP-9020278-EU');
  const cx650=catalog.getByRole('button',{name:/Elegir Corsair CX650 Bronze/});
  await expect(cx650).toHaveAccessibleDescription(/no tiene todos los cables directos/);
  await (await cardAction(catalog,{name:/Comparar ficha: Corsair CX650 Bronze/})).click();
  await search.fill('CP-9020222-EU');
  const cx750m=catalog.getByRole('button',{name:/Elegir Corsair CX750M Bronze/});
  await expect(cx750m).not.toHaveAccessibleDescription(/no tiene todos los cables directos/);
  await (await cardAction(catalog,{name:/Comparar ficha: Corsair CX750M Bronze/})).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const cable=catalog.getByRole('row',{name:/Cables PCIe independientes documentados/});
  const terminals=catalog.getByRole('row',{name:/Terminales PCIe 6\+2 documentados/});
  await expect(cable.getByRole('cell')).toHaveText(['1','2']);
  await expect(terminals.getByRole('cell')).toHaveText(['2','4']);
});
test('el filtro de fuente usa hueco y formato de la caja sin cambiar el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX','click');
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const before=await slots.allTextContents();
  await showAdvancedFilters(catalog);
  await catalog.getByRole('combobox',{name:'Tipo de pieza'}).selectOption('psu');
  const mode=catalog.locator('#real-psu-case-filter');
  const length=catalog.getByRole('spinbutton',{name:'Longitud máxima de la fuente (mm)'});
  await mode.getByRole('radio',{name:'Formatos de mi caja · hasta 130 mm',exact:true}).check();
  await expect(filterChoice(mode,'bottom')).toBeDisabled();
  await search.fill('ROG-LOKI-850P-SFX-L-GAMING');
  const loki=partCard(catalog,'asus-rog-loki-850p');
  await expect(loki).toBeVisible();
  await length.fill('124');
  await expect(loki).toHaveCount(0);
  await length.fill('125');
  await expect(loki).toBeVisible();
  expect(await slots.allTextContents()).toEqual(before);
});

test('el filtro SFX-L encuentra la Loki y separa SFX de 100 mm',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await showAdvancedFilters(catalog);
  await catalog.getByRole('combobox',{name:'Tipo de pieza'}).selectOption('psu');
  const format=catalog.locator('#real-psu-form-filter');
  await filterChoice(format,'SFX-L').check();
  await search.fill('ROG-LOKI-850P-SFX-L-GAMING');
  const loki=partCard(catalog,'asus-rog-loki-850p');
  await expect(loki).toBeVisible();
  await expect(specValue(loki,'Formato')).toHaveText('SFX-L');
  await expect(specValue(loki,'Longitud')).toHaveText('125 mm');
  await search.fill('SP850 BLACK');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await filterChoice(format,'SFX').check();
  const sfx=partCard(catalog,'lianli-sp850-black');
  await expect(sfx).toBeVisible();
  await expect(specValue(sfx,'Formato')).toHaveText('SFX');
  await expect(specValue(sfx,'Longitud')).toHaveText('100 mm');
});

test('el filtro de fuente combina potencia y formato sin cambiar las piezas',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const initial=await slots.allTextContents();
  const type=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const form=catalog.locator('#real-psu-form-filter');
  const watts=catalog.locator('#real-psu-watts-filter');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await showAdvancedFilters(catalog);
  await expect(form).toBeHidden();
  await type.selectOption('psu');
  await filterChoice(form,'SFX').check();
  await filterChoice(watts,'850').check();
  await search.fill('CP-9020284-EU');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await search.fill('CP-9020256-EU');
  await expect(catalog.getByRole('button',{name:/Elegir Corsair SF850/})).toBeVisible();
  await search.fill('CP-9020271-EU');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await catalog.getByRole('button',{name:'Quitar filtro Formato de fuente: SFX'}).click();
  await expect(catalog.getByRole('button',{name:/Elegir Corsair RM1000x/})).toBeVisible();
  await expect(filterChoice(watts,'850')).toBeChecked();
  await type.selectOption('ssd');
  await expect(watts).toBeHidden();
  await type.selectOption('psu');
  await expect(filterChoice(watts,'')).toBeChecked();
  expect(await slots.allTextContents()).toEqual(initial);
});
test('la caja se filtra con las medidas del montaje sin modificar sus piezas',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const initial=await slots.allTextContents();
  const type=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const form=catalog.locator('#real-case-board-filter');
  const room=catalog.getByRole('spinbutton',{name:'Espacio mínimo para la gráfica (mm)'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await showAdvancedFilters(catalog);
  await expect(form).toBeHidden();
  await type.selectOption('case');
  await catalog.getByRole('button',{name:'Usar medidas de mi PC'}).click();
  await expect(filterChoice(form,'mATX')).toBeChecked();
  await expect(room).toHaveValue('249');
  await expect(room).toBeFocused();
  await search.fill('FD-CA-MESH-C-MINI-BKO-TGD');
  await expect(catalog.getByRole('button',{name:/Elegir Fractal Design Meshify C Mini/})).toBeVisible();
  await room.fill('315.1');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await catalog.getByRole('button',{name:/Quitar filtro Hueco mínimo para gráfica/}).click();
  await expect(catalog.getByRole('button',{name:/Elegir Fractal Design Meshify C Mini/})).toBeVisible();
  await filterChoice(form,'ATX').check();
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await type.selectOption('ssd');
  await expect(form).toBeHidden();
  await type.selectOption('case');
  await expect(filterChoice(form,'')).toBeChecked();
  await expect(room).toHaveValue('');
  expect(await slots.allTextContents()).toEqual(initial);
});
test('dos fuentes con cuatro terminales muestran distinta evidencia de cables independientes',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('CP-9020271-EU');
  await (await cardAction(catalog,{name:/Comparar ficha: Corsair RM1000x/})).click();
  await search.fill('BP028EU');
  await (await cardAction(catalog,{name:/Comparar ficha: be quiet! Pure Power 13 M 1000 W/})).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const cable=catalog.getByRole('row',{name:/Cables PCIe independientes documentados/});
  const terminals=catalog.getByRole('row',{name:/Terminales PCIe 6\+2 documentados/});
  await expect(cable.getByRole('cell')).toHaveText(['4','No documentado']);
  await expect(terminals.getByRole('cell')).toHaveText(['4','4']);
});
test('la Radeon exacta distingue mínimo de fuente y recomendación adicional',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('RX-67XTYJFDV');
  const card=catalog.locator('#real-parts article').first();
  await expect(specValue(card,'Potencia de fuente publicada')).toHaveText('650 W');
  await expect(specValue(card,'Criterio de esa potencia')).toHaveText('Mínimo del fabricante');
  await expect(specValue(card,'Fuente recomendada adicional')).toHaveText('750 W');
  await expect(card).toContainText('recomienda 750 W');
  const select=card.getByRole('button',{name:/Elegir XFX Speedster SWFT 309 Radeon RX 6700 XT/});
  await expect(select).toHaveAccessibleDescription(/alcanza el mínimo.*recomienda 750 W/);
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await select.click();
  const status=page.locator('#real-checks');
  await expect(status).not.toContainText('recomienda 750 W');
  await expect(status).toContainText('Todo encaja');
});
test('el configurador avisa si un kit de cuatro módulos no cabe en una placa de dos ranuras',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  await applyPreset(page,'Compacto · Mini-ITX','click');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('KF556C40BBK4-128');
  const kit=catalog.getByRole('button',{name:/Elegir Kingston FURY Beast 128 GB DDR5-5600/});
  await expect(kit).toHaveAccessibleDescription(/4 módulos de RAM.*2 ranuras/);
  await filterChoice(catalog.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true}),'strict').check();
  await expect(kit).toHaveCount(0);
  await filterChoice(catalog.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true}),'').check();
  await kit.click();
  await expect(page.locator('#real-checks')).toContainText('solo dispone de 2 ranuras');
  await applyPreset(page,'Gaming 1440p · AM5','click');
  await expect(kit).not.toHaveAccessibleDescription(/4 módulos de RAM/);
});
const sharedPc=page=>page.locator('#shared-pc');
const slotNames=page=>page.locator('#real-build-slots .real-slot-model').allTextContents();
const ownBuild={...fixedBuilds.am5,ram:fixedBuilds.sff.ram,case:fixedBuilds['4k'].case};
const storeOwn=page=>page.addInitScript(build=>{if(!localStorage.getItem('piezaclave-real-v1'))localStorage.setItem('piezaclave-real-v1',JSON.stringify(build));},ownBuild);

test('un PC compartido se ve entero, con total y fotos, y solo se usa si se acepta',async ({page})=>{
  await servePrices(page,testOffers(Object.values(fixedBuilds.sff)));
  await page.goto(url);
  const before=await slotNames(page);
  const link=catalogBuildUrl(fixedBuilds.sff,url);
  await page.goto(link);
  const pc=sharedPc(page);
  await expect(page.locator('#dc-modal-title')).toHaveText('PC compartido');
  await expect(pc.locator('.shared-pc-parts li')).toHaveCount(8);
  await expect(pc.locator('.shared-pc-parts')).toContainText('MasterBox NR200');
  await expect(pc.locator('.budget-start-head strong')).toHaveText(/€$/);
  await expect(pc.locator('.shared-pc-fit summary')).toHaveText('Todo encaja');
  expect(await slotNames(page)).toEqual(before);
  await pc.getByRole('button',{name:'Ahora no'}).click();
  await expect(pc).toBeHidden();
  await expect(page).not.toHaveURL(/montaje-real=|#real-build-title/);
  expect(await slotNames(page)).toEqual(before);
  await page.goto(link);
  await pc.getByRole('button',{name:'Usar este PC'}).click();
  await expect(pc).toBeHidden();
  await expect(page).not.toHaveURL(/montaje-real=/);
  await expect(page.locator('#real-shared-load-status')).toHaveText('Ya es tu PC.');
  await expect(page.locator('#real-builder-parts-title')).toBeFocused();
  const after=await slotNames(page);
  expect(after.join()).toContain('NR200');
  await page.reload();
  expect(await slotNames(page)).toEqual(after);
});
test('usar un PC compartido guarda el propio y permite recuperarlo',anchoPropio,async ({page})=>{
  await storeOwn(page);
  await page.setViewportSize({width:320,height:590});
  await page.goto(catalogBuildUrl(fixedBuilds.sff,url));
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const pc=sharedPc(page),undo=page.getByRole('button',{name:'Recuperar el de antes'}),notice=page.locator('#real-shared-load-status');
  await expect(pc.getByRole('button',{name:'Seguir con el mío'})).toBeVisible();
  await expect(pc).toContainText('El tuyo se guarda en «Mis montajes»');
  expect(await pc.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  const before=await slotNames(page);
  await pc.getByRole('button',{name:'Usar este PC'}).press('Enter');
  await expect(notice).toHaveText('Ya es tu PC. El de antes está en «Mis montajes».');
  expect(await slotNames(page)).not.toEqual(before);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('piezaclave-real-builds-v1')).length)).toBe(1);
  await undo.press('Enter');
  await expect(notice).toHaveText('Montaje anterior recuperado.');
  await expect(undo).toBeHidden();
  expect(await slotNames(page)).toEqual(before);
  expect(await fitsWidth(page)).toBe(true);
  // Un cambio posterior retira el botón: ya no habría nada limpio que recuperar.
  await page.goto(catalogBuildUrl(fixedBuilds.sff,url));
  await pc.getByRole('button',{name:'Usar este PC'}).press('Enter');
  await expect(undo).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('piezaclave-real-builds-v1')).length)).toBe(1);
  await applyPreset(page,'Gaming 1440p · AM5');
  await expect(undo).toBeHidden();
  await expect(notice).toBeEmpty();
});
test('un PC compartido igual al propio, uno con conflictos y uno roto lo dicen',async ({page})=>{
  await storeOwn(page);
  const pc=sharedPc(page);
  await page.goto(catalogBuildUrl(ownBuild,url));
  await expect(pc.getByRole('button',{name:'Ya es tu PC. Verlo'})).toBeVisible();
  await page.goto(catalogBuildUrl({...fixedBuilds.am5,ram:fixedBuilds.am4.ram},url));
  await expect(pc.locator('.shared-pc-fit summary')).toHaveText('Hay piezas que no encajan');
  await pc.locator('.shared-pc-fit summary').click();
  await expect(pc.locator('.shared-pc-fit')).toContainText('La memoria no coincide');
  const before=await slotNames(page);
  await page.goto(url+'/?montaje-real=1.invalido');
  await expect(pc).toContainText('Este enlace no contiene un PC válido');
  await expect(pc.getByRole('button',{name:'Usar este PC'})).toHaveCount(0);
  await closeModal(page);
  await expect(page).not.toHaveURL(/montaje-real=/);
  expect(await slotNames(page)).toEqual(before);
});
// El service worker pide las navegaciones por su cuenta y se salta la guía simulada.
test.describe(()=>{
  test.use({serviceWorkers:'block'});
  test('«Usar este PC» desde una guía no pregunta dos veces, salvo que haya un montaje propio',async ({page})=>{
    const target=new URL(catalogBuildUrl(fixedBuilds.sff,url));
    await page.route('**/guias/prueba/',route=>route.fulfill({contentType:'text/html',body:'<a href="'+target.pathname+target.search+target.hash+'">Usar este PC</a>'}));
    await page.goto(url+'/guias/prueba/');
    await page.getByRole('link',{name:'Usar este PC'}).click();
    await expect(page.locator('#real-shared-load-status')).toHaveText('Ya es tu PC.');
    await expect(sharedPc(page)).toBeHidden();
    expect((await slotNames(page)).join()).toContain('NR200');
    await page.evaluate(build=>localStorage.setItem('piezaclave-real-v1',JSON.stringify(build)),ownBuild);
    await page.goto(url+'/guias/prueba/');
    await page.getByRole('link',{name:'Usar este PC'}).click();
    await expect(sharedPc(page).getByRole('button',{name:'Seguir con el mío'})).toBeVisible();
  });
});

test('el buscador entiende frases y siempre ofrece algo',async ({page})=>{
  await page.goto(url);
  const input=page.locator('#real-quick-search-input'),results=page.locator('#real-quick-search-results');
  await input.fill('grafica barata');
  await expect(results.locator('.search-label')).toHaveText('Tarjetas gráficas · precio de menor a mayor · las GT de oficina, al final');
  await expect(results.locator('.real-quick-item')).toHaveCount(8);
  await expect(results.locator('.real-quick-cat').first()).toHaveText(/gráfica/i);
  await results.getByRole('button',{name:/^Ver más/}).click();
  await expect(results.locator('.real-quick-item')).toHaveCount(24);
  await input.fill('ram 32 gb');
  await expect(results.locator('.real-quick-facts').first()).toHaveText(/^32 GB/);
  await input.fill('teclado');
  await expect(results.locator('.search-label')).toContainText('«teclado» va aparte');
  await expect(results.locator('.search-shortcut')).toHaveCount(3);
  expect(await fitsWidth(page)).toBe(true);
  await input.fill('pc para fortnite');
  await results.getByRole('button',{name:/PC para Fortnite/}).click();
  await expect(page.locator('#game-quick-title')).toHaveValue('Fortnite');
  await closeModal(page);
  await input.fill('pc 1000 euros');
  await results.getByRole('button',{name:/PC por 1.000 €/}).click();
  await expect(page.locator('#budget-start-amount')).toHaveValue('1.000');
});
test('los enlaces con presupuesto, juego o gráfica abren su ventana una sola vez',async ({page})=>{
  await page.goto(url+'/?presupuesto=1500');
  await expect(page.locator('#budget-start-amount')).toHaveValue('1.500');
  await expect(page).not.toHaveURL(/presupuesto/);
  await page.goto(url+'/?juego=Valorant');
  await expect(page.locator('#game-quick-title')).toHaveValue('Valorant');
  await page.goto(url+'/?juegos=RTX%205070');
  await expect(page.locator('#my-games-status')).toContainText('RTX 5070');
});

test('la vista previa de un archivo permite ver solo las piezas que cambiarían',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:590});
  await page.goto(url);
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await page.getByRole('link',{name:'Compartir',exact:true}).press('Enter');
  await openDetails(page.locator('#real-output-more'));
  const file=page.getByRole('region',{name:'Revisa las piezas del archivo'});
  const fixture={name:'compacto.json',mimeType:'application/json',buffer:Buffer.from(serializeRealBuildFile(fixedBuilds.sff))};
  await page.locator('#real-file-input').setInputFiles(fixture);
  const fileFilter=file.getByRole('checkbox',{name:'Solo piezas que cambiarían'});
  await expect(file.getByRole('listitem')).toHaveCount(8);
  await fileFilter.press('Space');
  await expect(file.getByRole('listitem')).toHaveCount(5);
  await expect(file.locator('#real-file-checks')).toBeVisible();
  expect(await slots.allTextContents()).toEqual(before);
  await file.getByRole('button',{name:'Cancelar',exact:true}).press('Enter');
  await page.locator('#real-file-input').setInputFiles(fixture);
  await expect(fileFilter).not.toBeChecked();
  await expect(file.getByRole('listitem')).toHaveCount(8);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('elige un SSD Samsung 970 o un KC600 por referencia e interfaz',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  await catalog.getByRole('combobox',{name:'Tipo de pieza'}).selectOption('ssd');
  const formats=catalog.locator('#real-storage-filter');
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await filterChoice(formats,'nvme').check();
  await search.fill('MZ-V7P1T0BW');
  const pro=catalog.getByRole('button',{name:'Elegir Samsung 970 PRO 1 TB'});
  await expect(pro).toBeVisible();
  await pro.click();
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
  await search.fill('SKC600/1024G');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await filterChoice(formats,'sata-25').check();
  const kc=catalog.getByRole('button',{name:'Elegir Kingston KC600 1024 GB'});
  await expect(kc).toBeVisible();
  await kc.click();
  await openSummary(page);
  await expect(page.locator('#real-summary')).toContainText('KC600 1024 GB');
});

test('filtra discos por capacidad e interfaz sin modificar el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.getByRole('list',{name:'Piezas de mi PC'}).getByRole('button');
  const before=await slots.allTextContents();
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const type=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  const capacity=catalog.locator('#real-storage-capacity-filter');
  const storage=catalog.locator('#real-storage-filter');
  await showAdvancedFilters(catalog);
  await expect(capacity).toBeHidden();
  await type.selectOption('ssd');
  await filterChoice(storage,'nvme').check();
  await filterChoice(capacity,'2000').check();
  await search.fill('MZ-V9S1T0BW');
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await search.fill('MZ-V9S2T0BW');
  await expect(catalog.getByRole('button',{name:/Elegir Samsung 990 EVO Plus 2 TB/})).toBeVisible();
  const chip=catalog.getByRole('button',{name:'Quitar filtro Capacidad: 2 TB o más'});
  await chip.click();
  await expect(filterChoice(capacity,'')).toBeChecked();
  await expect(filterChoice(storage,'nvme')).toBeChecked();
  await filterChoice(capacity,'2000').check();
  await type.selectOption('gpu');
  await expect(capacity).toBeHidden();
  await expect(chip).toHaveCount(0);
  await type.selectOption('ssd');
  await expect(filterChoice(capacity,'')).toBeChecked();
  expect(await slots.allTextContents()).toEqual(before);
});

test('compara por SKU el mismo tamaño en SATA y NVMe sin confundir formatos',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('MZ-76Q2T0BW');
  await (await cardAction(catalog,{name:/Comparar ficha: Samsung 860 QVO 2 TB/})).click();
  await search.fill('WDS200T2B0C');
  await (await cardAction(catalog,{name:/Comparar ficha: Western Digital WD Blue SN550 2 TB/})).click();
  await catalog.locator('#real-compare-jump').click();
  const panel=catalog.locator('#real-comparison');
  const formats=panel.getByRole('row').filter({hasText:'Interfaz y formato'});
  await expect(formats).toContainText('SATA 2.5');
  await expect(formats).toContainText('NVMe 2280');
  await expect(panel.getByRole('row').filter({hasText:'Capacidad nominal'}).getByRole('cell')).toHaveText(['2 TB','2 TB']);
});

test('distingue referencias WD SATA y muestra cuándo el M.2 no admite SATA',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await showAdvancedFilters(catalog);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('WDS100T3B0B');
  const card=catalog.locator('#real-parts article').first();
  const select=card.getByRole('button',{name:/Elegir Western Digital WD Blue SA510 M.2 1 TB/});
  await expect(specValue(card,'Interfaz y formato')).toHaveText('M.2 SATA 2280');
  await expect(select).toHaveAccessibleDescription(/no admite una unidad SATA M.2/);
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await select.click();
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
  await openSummary(page);
  await expect(page.locator('#real-summary')).toContainText('WD Blue SA510 M.2 1 TB');
  await closeModal(page);
  await search.fill('WDS100T3B0A');
  await expect(specValue(card,'Interfaz y formato')).toHaveText('SATA 2.5');
  await expect(card.getByRole('button',{name:/Elegir Western Digital WD Blue SA510 1 TB/})).toBeVisible();
  const formats=catalog.locator('#real-storage-filter');
  const category=catalog.getByRole('combobox',{name:'Tipo de pieza'});
  await expect(formats).toBeHidden();
  await category.selectOption('ssd');
  await filterChoice(formats,'sata-m2').check();
  await expect(catalog.locator('#real-results')).toContainText('No hay modelos');
  await search.fill('SA510');
  await expect(catalog.locator('#real-parts article')).toHaveCount(4);
  await category.selectOption('');
  await expect(formats).toBeHidden();
  await search.fill('WDS100T3B0A');
  await expect(specValue(card,'Interfaz y formato')).toHaveText('SATA 2.5');
});
test('el ejemplo Mini-ITX no muestra avisos y rechaza fuente ATX',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const preset=presetButton(page,'Compacto · Mini-ITX');
  await usePreset(page,preset,'click');
  const status=page.locator('#real-checks');
  await expect(preset).toHaveAttribute('aria-pressed','true');
  await expect(status).toContainText('Todo encaja');
  await expect(status.locator('.real-check-icon')).toHaveText('✓');
  await expect(status).not.toContainText('te falta mirar');
  await expect(status).not.toContainText('conector de alimentación juntos');
  await expect(status).not.toContainText('no encajan');
  await page.reload();
  await expect(preset).toHaveAttribute('aria-pressed','true');
  await openReview(page,'clearances');
  await expect(page.locator('#real-clearance-list')).toContainText('30 mm de margen nominal');
  await expect(page.locator('#real-clearance-gpu-length')).toContainText('Longitud');
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill('11348-03-20G');
  await expect(catalog.getByRole('button',{name:/Elegir Sapphire PULSE Radeon RX 9070 XT/})).toHaveAccessibleDescription(/límite de grosor/);
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill('CP-9020295-EU');
  const atx=catalog.getByRole('button',{name:/Elegir Corsair RM750e/});
  await expect(atx).toHaveAccessibleDescription(/fuente no encajan/);
  await closeModal(page);
  await atx.click();
  await expect(status).toContainText('fuente no encajan');
});
test('la lista copiada y descargada coincide y conserva la fuente de BIOS',async ({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
      if(window.__blockListCopy)throw Error('Permiso denegado');
      window.__copiedListTest=text;
    }},configurable:true});
  });
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill('B450M Pro4');
  await catalog.getByRole('button',{name:'Elegir ASRock B450M Pro4 para el montaje real',exact:true}).click();
  await openReview(page,'output');
  await openDetails(page.locator('#real-output-more'));
  const copy=page.getByRole('button',{name:'Copiar lista de piezas'});
  await copy.click();
  await expect(page.locator('#real-list-copy-status')).toContainText('Lista de piezas copiada');
  const copied=await page.evaluate(()=>window.__copiedListTest);
  expect(copied).toContain('BIOS P5.30');
  expect(copied).toContain('u=695');
  const event=page.waitForEvent('download');
  await page.getByRole('button',{name:'Descargar lista (.txt)'}).click();
  expect(await readFile(await (await event).path(),'utf8')).toBe(copied);
  await page.evaluate(()=>{window.__blockListCopy=true;});
  await copy.click();
  const manual=page.getByRole('textbox',{name:'Lista de piezas en texto'});
  await expect(manual).toBeFocused();
  await expect(manual).toHaveValue(copied);
  await applyPreset(page,'Gaming 1440p · AM5','click');
  await expect(manual).toBeHidden();
  await expect(page.locator('#real-list-copy-status')).toBeEmpty();
});

test('los avisos del montaje enlazan las fichas exactas sin modificar la selección',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:800});
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  await applyPreset(page,'Compacto · Mini-ITX');
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill(pendingGpu.query);
  await catalog.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await openReview(page,'compat');
  const checks=page.locator('#real-checks');
  const warning=checks.getByRole('listitem').filter({hasText:'Confirma las medidas pendientes de la gráfica'});
  const gpu=warning.getByRole('link',{name:/^Tarjeta gráfica: ficha oficial de /});
  const box=warning.getByRole('link',{name:/^Caja: ficha oficial de Cooler Master MasterBox NR200/});
  await expect(gpu).toHaveAttribute('href',/^https:\/\//);
  await expect(box).toHaveAttribute('href',/coolermaster/);
  await expect(box).toHaveAttribute('target','_blank');
  const saved=await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'));
  await box.focus();
  await expect(box).toBeFocused();
  expect(await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'))).toBe(saved);
  await page.addStyleTag({content:'html {font-size:200% !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await applyPreset(page,'Gaming 1440p · AM5');
  await expect(warning).toHaveCount(0);
});

test('el montaje enlaza la BIOS oficial de la placa y CPU elegidas',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  const checks=page.locator('#real-checks');
  await search.fill('B450M Pro4');
  await catalog.getByRole('button',{name:'Elegir ASRock B450M Pro4 para el montaje real',exact:true}).click();
  await expect(checks).toContainText('BIOS P5.30');
  await openReview(page,'compat');
  const table=checks.getByRole('listitem').filter({hasText:'BIOS P5.30'}).getByRole('link',{name:/^Consultar lista oficial de CPU y BIOS de ASRock/});
  const currentTable=checks.getByRole('link',{name:/^Consultar lista oficial de CPU y BIOS de ASRock/});
  await expect(table).toHaveAttribute('href',/u=695$/);
  await closeModal(page);
  await search.fill('5700X3D');
  await catalog.getByRole('button',{name:'Elegir AMD Ryzen 7 5700X3D para el montaje real',exact:true}).click();
  await expect(checks).toContainText('BIOS P8.01');
  await openReview(page,'compat');
  await expect(currentTable).toHaveAttribute('href',/u=759$/);
  await expect(checks).not.toContainText('no encajan');
});
test('la placa AM4 mini-ITX exige un anclaje distinto y advierte sobre la BIOS',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await search.fill('X570 Phantom Gaming-ITX/TB3');
  const select=catalog.getByRole('button',{name:/Elegir ASRock X570 Phantom Gaming-ITX/});
  await expect(select).toHaveAccessibleDescription(/descarta el encaje/);
  await select.click();
  const status=page.locator('#real-checks');
  await expect(status).toContainText('descarta el encaje de la refrigeración con esta placa');
  await expect(status).toContainText('P3.50');
  await search.fill('NH-U9S chromax.black');
  await catalog.getByRole('button',{name:/Elegir Noctua NH-U9S chromax.black/}).click();
  await expect(status).not.toContainText('no encajan');
  await expect(status).toContainText('P3.50');
});
test('un aviso de espacio abre y enfoca la medida exacta sin cambiar el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX');
  await search.fill('MCB-NR200P-KGNN-S00');
  await catalog.getByRole('button',{name:/Elegir Cooler Master MasterBox NR200P negra/}).press('Enter');
  const checks=page.locator('#real-checks');
  const panel=page.locator('#real-clearances');
  await expect(panel).not.toHaveAttribute('open','');
  await openReview(page,'compat');
  await checks.getByRole('button',{name:'Ver medidas de la gráfica',exact:true}).press('Enter');
  await expect(panel).toHaveAttribute('open','');
  const length=panel.locator('#real-clearance-gpu-length');
  await expect(length).toBeFocused();
  await expect(length).toBeInViewport();
  await expect(checks).toContainText('su conector de alimentación juntos');
  await closeModal(page);
  await search.fill('11348-03-20G');
  await catalog.getByRole('button',{name:/Elegir Sapphire PULSE Radeon RX 9070 XT/}).press('Enter');
  await openConflict(page,'gpu');
  const storage=await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'));
  const item=checks.getByRole('listitem').filter({hasText:'La gráfica supera el límite de grosor'});
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await item.getByRole('button',{name:'Ver medida y límite: Tarjeta gráfica (grosor)',exact:true}).press('Enter');
  const thickness=panel.locator('#real-clearance-gpu-thickness');
  await expect(thickness).toBeFocused();
  await expect(thickness).toContainText('Supera el límite en 1,6 mm');
  expect(await page.evaluate(()=>localStorage.getItem('piezaclave-real-v1'))).toBe(storage);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});

test('la revisión y la comparación distinguen los tres márgenes de GPU y los datos pendientes',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Compacto · Mini-ITX');
  await openReview(page,'clearances');
  const list=page.locator('#real-clearance-list');
  const gpu=list.getByRole('list',{name:'Medidas de la tarjeta gráfica',exact:true});
  await expect(gpu.getByRole('listitem')).toHaveCount(3);
  const thickness=gpu.locator('#real-clearance-gpu-thickness');
  const height=gpu.locator('#real-clearance-gpu-height');
  await expect(thickness.locator('strong')).toHaveText('Grosor');
  await expect(height.locator('strong')).toHaveText('Altura');
  await expect(height).toContainText('30 mm de margen nominal');
  await expect(thickness).toContainText('9,4 mm de margen nominal');
  await expect(thickness).toContainText('50,6 mm de pieza · 60 mm de límite');
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
  await closeModal(page);
  await search.fill('11348-03-20G');
  await (await cardAction(catalog,{name:/Comparar ficha: Sapphire PULSE Radeon RX 9070 XT/})).press('Enter');
  await catalog.getByRole('button',{name:'Ver comparación',exact:true}).press('Enter');
  await expect(catalog.getByRole('row',{name:/Espacio nominal en la caja/})).toContainText('Tarjeta gráfica (grosor): Supera el límite en 1,6 mm');
  await catalog.getByRole('button',{name:/Elegir Sapphire PULSE Radeon RX 9070 XT/}).press('Enter');
  await openReview(page,'clearances');
  await expect(thickness).toContainText('Supera el límite en 1,6 mm');
  await expect(thickness).toHaveAttribute('data-clearance','conflicto');
  await closeModal(page);
  await search.fill(pendingGpu.query);
  await catalog.getByRole('button',{name:pendingGpu.choose}).press('Enter');
  await openReview(page,'clearances');
  await expect(height).toContainText('Medidas no documentadas');
  await expect(height).toContainText('156 mm de límite');
  await expect(height).toHaveAttribute('data-clearance','pendiente');
  await applyPreset(page,'Gaming 1440p · AM5');
  await expect(height).toHaveCount(0);
});

test('el resumen señala la holgura exacta, un encaje justo y un exceso',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await openReview(page,'clearances');
  const clearance=page.locator('#real-clearance-list');
  await expect(clearance).toContainText('1 mm de margen nominal');
  await expect(clearance).toContainText('158 mm de pieza · 159 mm de límite');
  await closeModal(page);
  await search.fill('ACFRE00121A');
  await catalog.getByRole('button',{name:/Elegir ARCTIC Freezer 36 para/}).click();
  await expect(clearance).toContainText('Sin margen nominal');
  await expect(page.locator('#real-checks')).toContainText('Todo encaja');
  await search.fill('NH-D15 G2');
  await (await cardAction(catalog,{name:'Comparar ficha: Noctua NH-D15 G2',exact:true})).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const row=catalog.getByRole('row',{name:/Espacio nominal en la caja/});
  await expect(row).toContainText('Supera el límite en 9 mm');
  await expect(clearance).toContainText('Sin margen nominal');
  await catalog.getByRole('button',{name:/Elegir Noctua NH-D15 G2 para/}).click();
  await expect(clearance).toContainText('Supera el límite en 9 mm');
  await expect(page.locator('#real-checks')).toContainText('La refrigeración supera la altura admitida');
});
test('las GTX de perfil bajo muestran sus dimensiones y se añaden al montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('GV-N105TOC-4GL');
  const card=partCard(catalog,'gigabyte-gtx1050ti-oc-lp');
  await expect(specValue(card,'Longitud')).toHaveText('167 mm');
  await expect(specValue(card,'Conector de alimentación')).toHaveText('No requiere');
  await card.getByRole('button',{name:/^Elegir Gigabyte/}).click();
  await openSummary(page);
  await expect(page.locator('#real-summary')).toContainText('GV-N105TOC-4GL');
  await expect(page.locator('#real-checks')).not.toContainText('conector de alimentación juntos');
});

test('la RTX 2060 SUPER MINI y la 2070 SUPER VENTUS comparan medidas y conectores',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('ZT-T20610E-10M');
  await (await inMore(catalog.locator('[data-compare-id="zotac-rtx2060super-mini"]'))).click();
  await search.fill('RTX 2070 SUPER VENTUS OC');
  await (await inMore(catalog.locator('[data-compare-id="msi-rtx2070super-ventus-oc"]'))).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  await expect(panel.getByRole('row',{name:/^Longitud/}).getByRole('cell')).toHaveText(['209,6 mm','257 mm']);
  await expect(panel.getByRole('row',{name:/Conector de alimentación/}).getByRole('cell')).toHaveText(['8-pin','8+6-pin']);
});
test('las Gigabyte RX 5600 XT conservan medidas distintas según la revisión',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('GV-R56XTGAMING OC-6GD');
  await expect(catalog.locator('#real-parts article')).toHaveCount(2);
  for(const id of ['gigabyte-rx5600xt-gaming-oc','gigabyte-rx5600xt-gaming-oc-r2']){
    await (await inMore(catalog.locator('[data-compare-id="'+id+'"]'))).click();
  }
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  await expect(panel.getByRole('row',{name:/^Grosor/}).getByRole('cell')).toHaveText(['49,55 mm','40,4 mm']);
  await expect(panel.getByRole('row',{name:/^Longitud/}).getByRole('cell')).toHaveText(['279,85 mm','279,82 mm']);
});
test('el catálogo distingue las revisiones GTX 1650 D6 por SKU, medidas y cable',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('GV-N1656OC-4GD');
  await expect(catalog.locator('#real-parts article')).toHaveCount(4);
  const rev1=partCard(catalog,'gigabyte-gtx1650-d6-oc-rev1');
  const rev4=partCard(catalog,'gigabyte-gtx1650-d6-oc-rev4');
  await expect(specValue(rev1,'Conector de alimentación')).toHaveText('No requiere');
  await expect(specValue(rev4,'Conector de alimentación')).toHaveText('8-pin');
  await expect(rev4.getByRole('link',{name:/Ficha oficial/,includeHidden:true})).toHaveAttribute('href',/rev-40\/sp$/);
  for(const rev of [rev1,rev4]) await (await cardAction(rev,{name:/Comparar ficha/})).click();
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const cable=catalog.getByRole('row',{name:/Conector de alimentación/});
  await expect(cable).toContainText('No requiere');
  await expect(cable).toContainText('8-pin');
  await expect(catalog.getByRole('row',{name:/^Longitud/})).toContainText('153 mm');
});

test('el enlace abre la comparación y no carga ni comparte el montaje',async ({page,context})=>{
  await context.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
  await page.goto(url+'/?utm_source=prueba#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await search.fill('GV-N1656OC-4GD');
  for(const name of [/D6 OC 4G rev\. 4\.0/,/D6 OC 4G rev\. 1\.0/]){
    const card=catalog.locator('#real-parts article').filter({hasText:name});
    await (await cardAction(card,{name:/Comparar ficha/})).click();
  }
  await catalog.getByRole('button',{name:'Ver comparación'}).click();
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  await panel.getByRole('button',{name:'Copiar enlace de comparación'}).click();
  const link=panel.getByRole('textbox',{name:'Enlace a la comparación de piezas'});
  await expect(link).toBeFocused();
  const href=await link.inputValue(), u=new URL(href);
  expect([...u.searchParams.keys()]).toEqual(['comparar-piezas']);
  expect(u.hash).toBe('#real-comparison');
  await applyPreset(page,'Gaming 1440p · AM5','click');
  await page.goto(href);
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('columnheader').nth(1)).toContainText('rev. 4.0');
  await expect(panel.getByRole('columnheader').nth(2)).toContainText('rev. 1.0');
  await expect(presetButton(page,'Gaming 1440p · AM5')).toHaveAttribute('aria-pressed','true');
  await panel.getByRole('button',{name:/Quitar de comparación.*rev\. 4\.0/}).click();
  expect(new URL(page.url()).searchParams.has('comparar-piezas')).toBeFalsy();
  u.searchParams.append('comparar-piezas',u.searchParams.get('comparar-piezas'));
  await page.goto(u.href);
  await expect(panel).toBeHidden();
  await expect(catalog.locator('#real-compare-status')).toContainText('No se ha podido abrir este enlace');
  await expect(catalog.locator('#real-compare-bar')).not.toHaveAttribute('data-idle','');
});

test('solo diferencias oculta datos idénticos, no las fuentes ni los avisos',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  for(const [ref,id] of [['MZ-V9P1T0BW','samsung-990-pro-1tb'],['MZ-V9P2T0BW','samsung-990-pro-2tb']]){
    await search.fill(ref);
    const button=await inMore(catalog.locator('[data-compare-id="'+id+'"]'));
    await button.focus();
    await button.press('Enter');
  }
  const jump=catalog.getByRole('button',{name:'Ver comparación'});
  await jump.focus();await jump.press('Enter');
  const panel=catalog.getByRole('region',{name:/Comparación técnica/});
  const table=panel.getByRole('table');
  await expect(table.getByRole('row',{name:/Interfaz y formato/})).toBeVisible();
  const only=panel.getByRole('checkbox',{name:'Solo diferencias de especificación'});
  await only.focus();await only.press('Space');
  await expect(only).toBeChecked();
  await expect(only).toBeFocused();
  await expect(table.getByRole('row',{name:/Interfaz y formato/})).toHaveCount(0);
  await expect(table.getByRole('row',{name:/Capacidad nominal/}).getByRole('cell')).toHaveText(['1 TB','2 TB']);
  await expect(table.getByRole('row',{name:/Con mi montaje actual/})).toBeVisible();
  await expect(table.getByRole('link')).toHaveCount(2);
});
test.afterAll(async ()=>{
  if(server.listening)await new Promise((resolve,reject)=>{
    server.close(error=>error?reject(error):resolve());
  });
});

test('consulta precios por referencia desde catálogo y montaje, sin inventar una oferta',async ({page})=>{
  await page.goto(url);
  await openCatalog(page);
  await page.locator('#real-search').fill('MZ-V9P2T0BW');
  const card=page.locator('#real-parts article[data-reference="MZ-V9P2T0BW"]');
  const opener=await cardAction(card,{name:/Comparar precios de Samsung/});
  await opener.press('Enter');
  const dialog=page.getByRole('dialog',{name:'Comparar precios',exact:true});
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('MZ-V9P2T0BW');
  await expect(dialog).toContainText('España peninsular');
  await expect(dialog).toContainText('No hay ofertas verificadas');
  // Solo queda el acceso de búsqueda en Amazon, que no es una oferta.
  await expect(dialog.getByRole('link').filter({hasNotText:/Amazon/})).toHaveCount(0);
  await expect(dialog).not.toContainText('€');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await openSummary(page);
  await page.locator('#real-summary .real-summary-row').first().getByRole('button',{name:/Comparar precios/}).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText('MZ-V9P2T0BW');
  await dialog.getByRole('button',{name:'Cerrar comparación de precios'}).click();
  await expect(dialog).toBeHidden();
});

test('el catálogo y el montaje no presentan precios ni tiendas inventadas',async ({page})=>{
  await page.goto(url+'/?config=1&cpu=cpu5&budget=300#demo-precios');
  await expect(page.getByRole('heading',{name:'Monta tu PC',level:1})).toBeVisible();
  await expect(page.locator('#real-build-price')).toContainText('Total no disponible');
  await expect(page.locator('#real-build-price')).not.toContainText('€');
  await expect(page.locator('#parts, #demo-precios, #premontados, #budget, .mobile-cart')).toHaveCount(0);
  // El PVP histórico de la ficha no es una oferta. El resto de importes con céntimos sí se vigila.
  const content=await page.locator('main').textContent();
  expect(content.replace(/PVP oficial de lanzamiento[\d.]+,\d\d\s*€/g,'')).not.toMatch(/Tienda demo|PC Delta|PC Órbita|\d,\d\d\s*€/);
  await openCatalog(page);
  const search=page.locator('#real-search');
  await search.fill('MZ-V9P2T0BW');
  const card=page.locator('#real-parts article[data-reference="MZ-V9P2T0BW"]');
  await expect(card.getByText('Sin precio verificado',{exact:true})).toBeVisible();
  await card.getByRole('button',{name:/^Elegir /}).click();
  await openSummary(page);
  const summary=page.locator('#real-summary');
  await expect(summary.getByText('Sin precio verificado',{exact:true})).toHaveCount(8);
  await expect(summary).toContainText('MZ-V9P2T0BW');
  await expect(summary).not.toContainText('€');
  await page.goto(url+'/#premontados');
  await expect(page.locator('#premontados, .prebuilt-total')).toHaveCount(0);
  await expect(page.locator('#real-build-slots .real-slot')).toHaveCount(8);
});

test('el coste del montaje se actualiza al cambiar piezas y caducar una oferta con el diálogo abierto',async ({page})=>{
  const now=new Date('2026-12-05T08:30:00Z');
  await page.clock.install({time:now});
  const iso=offset=>new Date(+now+offset).toISOString();
  const ids=Object.values(fixedBuilds.am5);
  const target=fixedBuilds.am5.ssd;
  const rows=ids.map(id=>{
    const {reference,brand}=realProducts.find(part=>part.id===id);
    return {productId:id,reference,brand,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',condition:'new',
      merchantId:'test-one',merchant:'Comercio de prueba A',seller:'Vendedor de prueba',url:'https://test-one.example/'+id,
      priceCents:10000,shippingCents:399,observedAt:iso(-60000),expiresAt:iso(id===target?120000:3600000)};
  });
  rows.push({...rows.find(row=>row.productId===target),merchantId:'test-two',merchant:'Comercio de prueba B',
    url:'https://test-two.example/ssd',shippingCents:null,expiresAt:iso(3600000)});
  await page.route(/\/price-data\.js(?:\?[^#]*)?$/,r=>r.fulfill({contentType:'text/javascript',body:'export const publishedPrices='+JSON.stringify(rows)+';'}));
  await page.goto(url);
  const price=page.locator('#real-build-price');
  await expect(price).toContainText('Total: 803,99');
  await expect(price).toContainText('Montaje completo');
  await page.locator('#real-price-more summary').click();
  const detail=page.locator('#real-price-detail');
  await expect(detail).toContainText('Con precio: 8.');
  await expect(detail).toContainText('un envío por tienda');
  await applyPreset(page,'Gaming 1080p · AM4','click');
  await expect(price).toContainText(/Subtotal: \d/);
  await expect(detail).toContainText(/Sin oferta: \d\./);
  await openPresets(page);
  await page.getByRole('button',{name:'Recuperar mi montaje anterior'}).click();
  await closeModal(page);
  await expect(price).toContainText('Montaje completo');

  await openSummary(page);
  const partStatus=page.locator('#real-summary [data-price-part="'+target+'"]');
  await expect(partStatus).toContainText(/100,00\s€ \+ 3,99\s€ envío/);
  const opener=partStatus.locator('xpath=../..').getByRole('button',{name:/Comparar precios/});
  await opener.click();
  const dialog=page.getByRole('dialog',{name:'Comparar precios',exact:true});
  await expect(dialog.getByRole('link')).toHaveCount(2);
  await dialog.getByRole('link',{name:/Comercio de prueba A/}).focus();
  await page.clock.fastForward(121000);
  await expect(dialog.getByRole('link')).toHaveCount(1);
  await expect(dialog.getByRole('button',{name:'Cerrar comparación de precios'})).toBeFocused();
  await expect(dialog).toContainText('falta el envío');
  await expect(price).toContainText('Subtotal: 703,99');
  await expect(price).toContainText('1 con envío por confirmar');
  await expect(detail).toContainText('Con envío por confirmar: 1.');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(partStatus).toContainText('Envío por confirmar');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});

test('el archivo real permite recuperar un montaje sin reemplazarlo hasta revisar',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const panel=page.locator('#real-output');
  const name=presetButton(page,'Compacto · Mini-ITX');
  const tower=presetButton(page,'Gaming 1080p · AM4');
  await usePreset(page,name,'press');
  await openReview(page,'output');
  await openDetails(page.locator('#real-output-more'));
  const backup=page.waitForEvent('download');
  await panel.getByRole('button',{name:'Descargar montaje (.json)',exact:true}).press('Enter');
  const download=await backup;
  expect(download.suggestedFilename()).toBe('PiezaClave-montaje-real.json');
  const content=await readFile(await download.path());
  await usePreset(page,tower,'press');
  const input=panel.locator('#real-file-input');
  const file={name:'montaje.json',mimeType:'application/json',buffer:content};
  const preview=panel.getByRole('region',{name:'Revisa las piezas del archivo'});
  await input.setInputFiles({...file,buffer:Buffer.from('{}')});
  await expect(panel.locator('#real-file-status')).toContainText('no válido');
  await expect(preview).toBeHidden();
  await input.setInputFiles(file);
  await expect(preview.getByRole('heading')).toBeFocused();
  await expect(preview.getByRole('listitem')).toHaveCount(8);
  await expect(preview).toContainText('MasterBox NR200');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await expect(tower).toHaveAttribute('aria-pressed','true');
  await preview.getByRole('button',{name:'Cancelar',exact:true}).press('Enter');
  await expect(tower).toHaveAttribute('aria-pressed','true');
  await input.setInputFiles(file);
  await preview.getByRole('button',{name:'Cargar montaje del archivo',exact:true}).press('Enter');
  await expect(name).toHaveAttribute('aria-pressed','true');
  const undo=panel.getByRole('button',{name:'Deshacer carga de archivo'});
  await expect(undo).toBeFocused();
  await undo.press('Enter');
  await expect(tower).toHaveAttribute('aria-pressed','true');
  await expect(undo).toBeHidden();
});

test('la vista previa de archivo distingue cambios y se actualiza sin cargarlo',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:560});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const compact=presetButton(page,'Compacto · Mini-ITX');
  const tower=presetButton(page,'Gaming 1440p · AM5');
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await page.getByRole('link',{name:'Compartir',exact:true}).press('Enter');
  await openDetails(page.locator('#real-output-more'));
  await page.locator('#real-file-input').setInputFiles({
    name:'montaje.json',mimeType:'application/json',buffer:Buffer.from(serializeRealBuildFile(fixedBuilds.sff))
  });
  const preview=page.getByRole('region',{name:'Revisa las piezas del archivo'});
  await expect(preview).toContainText('Cambiarían 5 de 8 piezas');
  const box=preview.getByRole('listitem').filter({hasText:'MasterBox NR200'});
  await expect(box).toContainText('Ahora: be quiet! Pure Base 501 DX negra');
  await expect(preview.getByRole('listitem').filter({hasText:'Sin cambios'})).toHaveCount(3);
  expect(await slots.allTextContents()).toEqual(before);
  await usePreset(page,compact,'press');
  await expect(preview).toContainText('Las 8 piezas ya coinciden con tu montaje');
  await expect(preview.getByRole('listitem').filter({hasText:'Sin cambios'})).toHaveCount(8);
  await usePreset(page,tower,'press');
  await expect(preview).toContainText('Cambiarían 5 de 8 piezas');
  await preview.getByRole('button',{name:'Cancelar',exact:true}).press('Enter');
  await expect(preview).toBeHidden();
  expect(await slots.allTextContents()).toEqual(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});

test('exporta desde el constructor y vuelve al mismo punto',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const slots=catalog.locator('#real-build-slots .real-slot');
  const before=await slots.allTextContents();
  const jump=catalog.getByRole('link',{name:'Compartir',exact:true});
  const output=page.locator('#real-output');
  await expect(output.locator('#real-file-download')).toBeHidden();
  await jump.press('Enter');
  await expect(page.locator('#dc-modal-title')).toHaveText('Compartir');
  await expect(modalClose(page)).toBeFocused();
  await expect(output.getByRole('button',{name:'Copiar enlace'})).toBeVisible();
  await openDetails(page.locator('#real-output-more'));
  await expect(output.getByRole('button',{name:'Descargar montaje (.json)'})).toBeVisible();
  await expect(output.getByRole('button',{name:'Copiar lista de piezas'})).toBeVisible();
  await output.getByRole('link',{name:'Volver a mi montaje',exact:true}).press('Enter');
  await expect(modalBackdrop(page)).toBeHidden();
  await expect(jump).toBeFocused();
  expect(await slots.allTextContents()).toEqual(before);
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});

test('flujo de publicación: ajustar una pieza, resolver un conflicto y exportar la lista actual',async ({page})=>{
  await page.goto(url);
  const catalog=page.getByRole('region',{name:'Catálogo de piezas'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const cpu=catalog.getByRole('button',{name:/Cambiar Procesador/});
  const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  const release='v'+pkg.version.replace(/^(\d+)\.(\d+)\.0$/,(_,a,b)=>a+'.'+b.padStart(2,'0'));
  await expect(page.locator('footer')).toContainText(release);
  await page.getByRole('link',{name:'Saltar al configurador'}).press('Enter');
  await openCatalogFromSlot(page,cpu);
  await expect(search).toBeFocused();
  await expect(catalog.locator('#real-category')).toHaveValue('cpu');
  await expect(catalog.locator('#real-replace-current')).toContainText('Ryzen 5 7600');
  await catalog.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
  await search.fill('100-100000927BOX');
  await catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/}).press('Enter');
  await openConflict(page,'cpu');
  const issue=page.locator('#real-checks li').filter({hasText:'El procesador y la placa usan sockets distintos.'});
  await issue.getByRole('button',{name:'Ver alternativas de Procesador'}).press('Enter');
  await search.fill('100-100001015BOX');
  await catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 7600/}).press('Enter');
  await expect(catalog.locator('#real-builder-health')).toHaveText('Todo encaja');
  await catalog.getByRole('link',{name:'Compartir',exact:true}).press('Enter');
  await openDetails(page.locator('#real-output-more'));
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Descargar lista (.txt)',exact:true}).press('Enter');
  const file=await download;
  const contents=await readFile(await file.path(),'utf8');
  expect(contents).toContain('100-100001015BOX');
  expect(contents).not.toContain('100-100000927BOX');
  expect(contents).not.toMatch(/\d\s*€/);
  await page.reload();
  await expect(cpu).toContainText('Ryzen 5 7600');
});

test('guardar y exportar se distinguen con teclado y no desbordan a 320 px',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.goto(url+'/#real-builder');
  const share=page.getByRole('region',{name:'Enlace a mi PC'});
  await expect(page.getByRole('button',{name:'Copiar lista de piezas'})).toBeHidden();
  await expect(share).toBeHidden();
  await page.locator(reviewTriggers.output).press('Enter');
  await expect(page.locator('.cart.real-build')).toHaveAttribute('data-dc-tab','output');
  await expect(page.getByRole('region',{name:'Lista de piezas',exact:true})).toBeHidden();
  await expect(share).toBeVisible();
  await openDetails(page.locator('#real-output-more'));
  await expect(page.getByRole('region',{name:'Lista de piezas',exact:true})).toBeVisible();
  await modalClose(page).press('Enter');
  await expect(share).toBeHidden();
  await applyPreset(page,'Compacto · Mini-ITX','click');
  await openReview(page,'output');
  await expect(share).toBeVisible();
  await expect(share.getByRole('button',{name:'Copiar enlace'})).toBeVisible();
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await openReview(page,'saved');
  await expect(page.getByRole('button',{name:'Guardar copia'})).toBeVisible();
  await expect(share).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
});

for(const width of [320,390,1440])test(`formato y acciones de exportación se distinguen a ${width} px con texto al 200%`,anchoPropio,async ({page})=>{
  await page.setViewportSize({width,height:800});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await page.getByRole('link',{name:'Compartir',exact:true}).press('Enter');
  const output=page.locator('#real-output');
  await expect(modalClose(page)).toBeFocused();
  await openDetails(page.locator('#real-output-more'));
  const options=[
    ['Lista de piezas','.txt / .md',['#real-list-copy','#real-markdown-copy','#real-download','#real-print']],
    ['Archivo del montaje','.json',['#real-file-download','#real-file-choose']],
    ['Enlace a mi PC',null,['#real-share-whatsapp','#real-build-copy']]
  ];
  for(const [name,format,actions] of options){
    const card=output.getByRole('region',{name,exact:true});
    if(format)await expect(card.locator('.real-output-format')).toHaveText(format);
    const outer=await card.boundingBox();
    expect(outer).not.toBeNull();
    for(const id of actions){
      const box=await card.locator(id).boundingBox();
      expect(box).not.toBeNull();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThan(outer.x);
      expect(box.x+box.width).toBeLessThan(outer.x+outer.width);
    }
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
});

test('la cabecera separa el montaje activo de la revisión sin tapar controles',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const header=page.locator('.real-builder-head');
    const active=header.locator('.real-builder-current #real-builder-identity');
    const review=header.locator('.real-builder-health-row');
    const link=review.getByRole('link',{name:'Revisar montaje',exact:true});
    await expect(header.locator('.eyebrow')).toHaveCount(0);
    const parts=page.getByRole('list',{name:'Piezas de mi PC'});
    await expect(parts.getByRole('listitem')).toHaveCount(8);
    await expect(page.locator('.real-builder-parts-head')).toHaveText('Piezas de mi PC');
    await expect(active).toHaveText('Ejemplo: Gaming 1440p · AM5');
    await expect(review.locator('[role=status]')).toBeVisible();
    await expect(review.locator('[role=status]')).toHaveAttribute('data-level','ok');
    const box=await link.boundingBox();
    // El diseño C lo dejó como píldora de 32 px (sigue por encima de los 24 px de WCAG 2.2).
    expect(box.height).toBeGreaterThanOrEqual(32);
    expect(box.height).toBeLessThan(56);
    await expect(link).toHaveText('Revisar');
    if(width<540)expect((await boxOf(active)).y).toBeLessThan((await boxOf(review)).y);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await link.press('Enter');
    await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
    await modalClose(page).press('Enter');
    await expect(link).toBeFocused();
  }
});

test('la pieza actual y la búsqueda de alternativas se distinguen sin cambiar la selección',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    const step=page.getByRole('heading',{name:'Elige una alternativa',exact:true});
    const search=page.locator('#real-search');
    await expect(step).toHaveCount(0);
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    await openCatalogFromSlot(page,'gpu');
    const current=page.getByRole('region',{name:'Cambiar pieza: Tarjeta gráfica',exact:true});
    await expect(current.locator('.real-current-part')).toContainText('RTX 5070');
    await expect(current.getByRole('button',{name:'Comparar pieza actual',exact:true})).toBeVisible();
    await expect(step).toHaveCount(1);
    expect((await boxOf(step)).height).toBeLessThanOrEqual(1);
    await expect(search).toBeFocused();
    await expect(search).toHaveAccessibleName('Buscar por modelo o referencia');
    await expect(search).toHaveAccessibleDescription(/Cambiar pieza: Tarjeta gráfica.*RTX 5070/);
    const visibleSearchLabel=page.locator('#real-search-visible-label');
    await expect(visibleSearchLabel).toHaveText('Modelo o referencia');
    expect((await boxOf(visibleSearchLabel)).y).toBeGreaterThan((await boxOf(current)).y);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await current.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
    await expect(step).toHaveCount(0);
    await expect(search).toBeFocused();
    expect(await slots.allTextContents()).toEqual(before);
  }
});

for(const width of [320,390,1280,1440])for(const scale of [100,200]){
  test(`la pieza actual gana sitio al cambiar a ${width}px, ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto(url+'/#real-builder');
    if(scale===200)await page.addStyleTag({content:'html{font-size:200% !important} body{font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await openCatalogFromSlot(page,'gpu');
    const current=page.locator('#real-replace-current'), ref=page.locator('#real-replace-reference');
    const label=page.locator('.real-current-part > span');
    const compare=page.locator('#real-replace-compare');
    const search=page.locator('#real-search');
    await expect(current).toHaveText(before[1]);
    await expect(ref).not.toBeEmpty();
    await expect(search).toBeFocused();
    const [badge,model,sku,action]=await Promise.all([label.boundingBox(),current.boundingBox(),ref.boundingBox(),compare.boundingBox()]);
    if(width>=1280&&scale===100){
      expect(model.x).toBeGreaterThan(badge.x+badge.width);
      expect(sku.x).toBeCloseTo(model.x,0);
      expect(action.x).toBeGreaterThan(model.x+model.width);
    }else if(width<1280)expect(model.y).toBeGreaterThanOrEqual(badge.y+badge.height);
    expect(action.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await compare.press('Enter');
    await expect(compare).toHaveAttribute('aria-pressed','true');
    await compare.press('Enter');
    await expect(compare).toHaveAttribute('aria-pressed','false');
    expect(await slots.allTextContents()).toEqual(before);
  });
}

for(const width of [320,390,1280,1440])for(const scale of [100,200]){
  test(`barra de alternativas compacta a ${width}px, ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto(url+'/#real-builder');
    if(scale===200)await page.addStyleTag({content:'html{font-size:200% !important} body{font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await openCatalogFromSlot(page,'gpu');
    const search=page.locator('#real-search'), form=page.locator('.real-filters');
    const other=page.locator('#real-replace-switch-toggle'), filters=page.locator('#real-advanced-toggle');
    const wide=width>=1280&&scale===100;
    await expect(search).toBeFocused();
    await search.fill('RTX');
    await expect(other).toBeVisible();
    await expect(filters).toBeVisible();
    const [input,jump,options]=await Promise.all([search.boundingBox(),other.boundingBox(),filters.boundingBox()]);
    if(wide){
      expect(input.x+input.width).toBeLessThan(jump.x);
      expect(jump.x+jump.width).toBeLessThan(options.x);
      expect(Math.abs(input.y-jump.y)).toBeLessThan(3);
      expect(Math.abs(jump.y-options.y)).toBeLessThan(3);
    }else expect(input.y+input.height).toBeLessThan(jump.y);
    expect(Math.min(jump.height,options.height)).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Tab');
    await expect(other).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#real-replace-switch')).toHaveAttribute('open','');
    expect((await boxOf(other)).width).toBeGreaterThan((await boxOf(form)).width-4);
    await other.press('Enter');
    await page.keyboard.press('Tab');
    await expect(filters).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#real-advanced')).toHaveAttribute('open','');
    expect((await boxOf(filters)).width).toBeGreaterThan((await boxOf(form)).width-4);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await filters.press('Enter');
    await expect(search).toHaveValue('RTX');
    expect(await slots.allTextContents()).toEqual(before);
  });
}

for(const width of [320,390,1280,1440])for(const scale of [100,200]){
  test(`filtros activos legibles a ${width}px, ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto(url+'/#real-builder');
    if(scale===200)await page.addStyleTag({content:'html{font-size:200% !important} body{font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await openCatalogFromSlot(page,'gpu');
    const search=page.locator('#real-search');
    await search.fill('RTX');
    const active=page.getByRole('list',{name:'Filtros activos 2',exact:true});
    const label=page.locator('#real-active-filters-label');
    const compatibility=active.getByRole('button',{name:/Quitar filtro Compatibilidad/});
    const query=active.getByRole('button',{name:/Quitar filtro Búsqueda: RTX/});
    await expect(compatibility).toBeVisible();
    await expect(label).toHaveText('Filtros activos 2');
    // La búsqueda vuelve a pintar los filtros: se repite hasta medir las tres cajas a la vez.
    await expect(async ()=>{
      const [head,chip,list]=await Promise.all([label.boundingBox(),compatibility.boundingBox(),active.boundingBox()]);
      expect(chip&&list).toBeTruthy();
      if(width>=1280&&scale===100){
        expect(head.x+head.width).toBeLessThan(list.x);
        expect(Math.abs(head.y-chip.y)).toBeLessThan(2);
      // En pantallas estrechas el rótulo queda solo para lectores de pantalla.
      }else if(head?.height>1)expect(apart(head,chip)).toBe(true);
      expect(chip.height).toBeGreaterThanOrEqual(44);
    }).toPass({timeout:10000});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await query.press('Enter');
    await expect(search).toHaveValue('');
    await expect(page.getByRole('button',{name:/Quitar filtro Compatibilidad/})).toBeFocused();
    await expect(label).toHaveText('Filtros activos 1');
    expect(await slots.allTextContents()).toEqual(before);
  });
}

for(const width of [1280,1440])for(const scale of [100,200]){
  test(`fichas de alternativas sin categoría repetida a ${width}px, ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto(url+'/#real-builder');
    if(scale===200)await page.addStyleTag({content:'html{font-size:200% !important} body{font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    const search=page.locator('#real-search');
    await openCatalogFromSlot(page,'gpu');
    await expect(search).toBeFocused();
    await search.fill('DUAL-RTX5070-O12G');
    const card=page.locator('#real-parts article').filter({has:page.getByRole('heading',{name:'ASUS Dual GeForce RTX 5070 12 GB OC',exact:true})});
    const category=card.locator('.real-card-category');
    await expect(category).toHaveText('Tarjeta gráfica');
    expect(await category.evaluate(el=>el.offsetWidth)).toBeLessThanOrEqual(1);
    await expect(card).toHaveAttribute('data-reference','DUAL-RTX5070-O12G');
    await expect(card.locator('.real-candidate-badge')).toHaveText('Pieza actual');
    expect((await boxOf(pickButton(card,'ASUS Dual'))).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await page.locator('#real-replace-all').press('Enter');
    await search.fill('DUAL-RTX5070-O12G');
    expect(await category.evaluate(el=>el.offsetWidth)).toBeGreaterThan(1);
    expect(await slots.allTextContents()).toEqual(before);
  });
}

test('guardar y exportar explican su destino y conservan la navegación de ida y vuelta',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    const tools=page.getByRole('group',{name:'Acciones de mi montaje'});
    const save=tools.getByRole('link',{name:'Guardar',exact:true});
    const output=tools.getByRole('link',{name:'Compartir',exact:true});
    await expect(save).toHaveAccessibleDescription('Montajes guardados en este navegador.');
    await expect(output).toHaveAccessibleDescription('Enlace, WhatsApp, lista de piezas o archivo.');
    expect(await tools.locator('.visually-hidden').evaluateAll(hints=>hints.length===2&&hints.every(hint=>hint.offsetHeight===1))).toBe(true);
    if(width===1440)expect((await boxOf(save)).y).toBe((await boxOf(output)).y);
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    if(width<540)expect((await boxOf(output)).y).toBeGreaterThan((await boxOf(save)).y);
    await save.press('Enter');
    await expect(page.locator('#dc-modal-title')).toHaveText('Mis montajes');
    await expect(modalClose(page)).toBeFocused();
    await page.locator('#real-saved .real-saved-return').press('Enter');
    await expect(modalBackdrop(page)).toBeHidden();
    await expect(save).toBeFocused();
    await output.press('Enter');
    await expect(page.locator('#dc-modal-title')).toHaveText('Compartir');
    await expect(modalClose(page)).toBeFocused();
    await page.locator('#real-output a[href="#real-output-jump"]').press('Enter');
    await expect(output).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
});

test('las medidas distinguen el resultado y los datos de referencia con texto ampliado',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:780});
  await page.goto(url+'/#real-builder');
  await applyPreset(page,'Compacto · Mini-ITX');
  const panel=page.locator('#real-clearances');
  await openReview(page,'clearances');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const measuresList=panel.getByRole('list',{name:'Medidas de la caja',exact:true});
  await expect(measuresList).toHaveAccessibleDescription('Márgenes nominales. Comprueba cables, ventiladores y radiadores antes de comprar.');
  const calculation=panel.getByText('Margen = límite publicado de la caja menos la medida de la pieza. Si falta un dato, no se calcula.',{exact:true});
  expect((await boxOf(measuresList)).y).toBeLessThan((await boxOf(calculation)).y);
  const thickness=panel.locator('#real-clearance-gpu-thickness');
  const label=thickness.locator('.real-clearance-label');
  const measures=thickness.locator('small');
  await expect(label).toHaveText('9,4 mm de margen nominal');
  await expect(measures).toHaveText('50,6 mm de pieza · 60 mm de límite');
  expect((await boxOf(label)).y).toBeLessThan((await boxOf(measures)).y);
  const fittingColor=await label.evaluate(el=>getComputedStyle(el).backgroundColor);
  const search=page.locator('#real-search');
  await closeModal(page);
  await openCatalog(page);
  await search.fill('11348-03-20G');
  await page.getByRole('button',{name:/Elegir Sapphire PULSE Radeon RX 9070 XT/}).press('Enter');
  await openReview(page,'clearances');
  await expect(label).toHaveText('Supera el límite en 1,6 mm');
  expect(await label.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(fittingColor);
  await openConflict(page,'gpu');
  await page.getByRole('button',{name:'Ver medida y límite: Tarjeta gráfica (grosor)',exact:true}).press('Enter');
  await expect(thickness).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
});

test('el atajo a las holguras desplaza al dato en escritorio con texto al 200%',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await applyPreset(page,'Compacto · Mini-ITX');
  await openCatalog(page);
  await page.locator('#real-search').fill('MCB-NR200P-KGNN-S00');
  await page.getByRole('button',{name:/Elegir Cooler Master MasterBox NR200P negra/}).press('Enter');
  await openReview(page,'compat');
  await page.getByRole('button',{name:'Ver medidas de la gráfica',exact:true}).press('Enter');
  const length=page.locator('#real-clearance-gpu-length');
  await expect(length).toBeFocused();
  await expect(length).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(1440);
});

test('las piezas seleccionadas distinguen el modelo y las acciones a 320 px con texto al 200%',anchoPropio,async ({page})=>{
  await page.setViewportSize({width:320,height:780});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const toggle=page.locator('#real-summary-title');
  await expect(page.locator('#real-summary')).toBeHidden();
  await openReview(page,'compat');
  await expect(toggle).toHaveAccessibleName('Tus piezas');
  if(await page.locator('#real-summary-panel').getAttribute('open')===null)await toggle.press('Enter');
  await toggle.focus();
  await expect(toggle).toBeFocused();
  const summary=page.getByRole('list',{name:'Tus piezas',exact:true});
  await expect(summary.getByRole('listitem')).toHaveCount(8);
  const gpu=summary.getByRole('listitem').filter({hasText:'DUAL-RTX5070-O12G'});
  await expect(gpu.locator('.real-summary-model')).toHaveText('ASUS Dual GeForce RTX 5070 12 GB OC');
  await expect(gpu.locator('.real-summary-category')).toHaveText('Tarjeta gráfica');
  await expect(gpu.locator('.real-summary-reference')).toHaveText('DUAL-RTX5070-O12G');
  await expect(gpu.getByRole('link',{name:/Ficha oficial/})).toBeVisible();
  const next=gpu.getByRole('button',{name:'Buscar alternativas para Tarjeta gráfica',exact:true});
  await expect.poll(async()=>(await next.boundingBox())?.height??0).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await next.press('Enter');
  await expect(page.locator('#real-search')).toBeFocused();
  await expect(page.locator('#real-replace-reference')).toHaveText('DUAL-RTX5070-O12G');
});

for(const width of [320,390,1440])test(`la revisión muestra el resultado sin preámbulo y conserva el regreso a ${width} px con texto al 200%`,anchoPropio,async ({page})=>{
  await page.setViewportSize({width,height:800});
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  const jump=page.getByRole('link',{name:'Revisar montaje',exact:true});
  const parts=page.locator('#real-build-slots .real-slot-model');
  const before=await parts.allTextContents();
  await jump.press('Enter');
  const review=page.getByRole('complementary',{name:'Comprueba tu montaje'});
  await expect(page.locator('#dc-modal-title')).toHaveText('Compatibilidad y piezas');
  await expect(modalClose(page)).toBeFocused();
  await expect(modalClose(page)).toBeInViewport();
  await expect(review.locator('.real-review-intro > p')).toHaveCount(0);
  const results=review.getByRole('region',{name:'Resultado de la revisión',exact:true});
  await expect(results).toContainText('Todo encaja');
  await expect(results).toBeInViewport();
  expect((await boxOf(modalClose(page))).height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  await page.keyboard.press('Escape');
  await expect(modalBackdrop(page)).toBeHidden();
  await expect(jump).toBeFocused();
  expect(await parts.allTextContents()).toEqual(before);
});

for(const width of [320,390,1440])test(`la bandeja solo ocupa espacio cuando hay fichas a ${width} px con texto al 200%`,anchoPropio,async ({page})=>{
  await page.setViewportSize({width,height:800});
  await page.goto(url+'/#catalogo-real');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await page.locator('#real-search').focus();
  await expect(page.locator('#real-coverage')).toBeVisible();
  const tray=page.getByRole('group',{name:'Comparar fichas',exact:true});
  const status=tray.getByRole('status');
  const jump=tray.getByRole('button',{name:'Ver comparación',exact:true});
  await openDetails(page.locator('#real-parts .real-card-more').first());
  const button=page.locator('#real-parts .real-compare-toggle').first();
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await expect(status).toBeEmpty();
  await expect(jump).toBeHidden();
  await expect(tray).toHaveAttribute('data-idle','');
  expect((await boxOf(tray)).height).toBeLessThanOrEqual(1);
  const cardOffset=()=>button.evaluate(el=>el.closest('article').getBoundingClientRect().top + scrollY);
  const beforeOffset=await cardOffset();
  const buttonPosition=()=>button.evaluate(el=>el.getBoundingClientRect().top);
  await button.evaluate(el=>{
    el.scrollIntoView({block:'end',behavior:'instant'});
    window.scrollBy({top:12,behavior:'instant'});
    el.focus({preventScroll:true});
  });
  const onScreen=await buttonPosition();
  await button.press('Enter');
  await expect(button).toBeFocused();
  expect(Math.abs((await buttonPosition())-onScreen)).toBeLessThan(2);
  await expect(status).toContainText('1 de 3 piezas para comparar');
  await expect(jump).toHaveAttribute('aria-expanded','false');
  await expect(tray).not.toHaveAttribute('data-idle','');
  expect(await cardOffset()).toBeGreaterThan(beforeOffset+44);
  expect((await boxOf(jump)).height).toBeGreaterThanOrEqual(44);
  await jump.press('Enter');
  await expect(page.locator('#real-comparison-title')).toBeFocused();
  await page.getByRole('button',{name:'Vaciar comparación',exact:true}).press('Enter');
  await expect(jump).toBeHidden();
  await expect(status).toHaveText('Comparación vacía.');
  await expect(tray).toHaveAttribute('data-idle','');
  expect(await cardOffset()).toBeCloseTo(beforeOffset,0);
  await expect(page.locator('#real-search')).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  expect(await slots.allTextContents()).toEqual(before);
});

test('el catálogo lleva directo a la búsqueda y las alternativas conservan su contexto',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    await openCatalog(page);
    const catalog=page.getByRole('heading',{name:'Catálogo de piezas',exact:true});
    const discovery=page.locator('.real-discovery');
    const alternative=page.getByRole('heading',{name:'Elige una alternativa',exact:true});
    const search=page.locator('#real-search');
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await expect(catalog).toBeVisible();
    await expect(discovery.getByRole('heading')).toHaveCount(0);
    await expect(discovery.locator(':scope > :not([hidden]):visible').first()).toHaveAttribute('role','search');
    expect((await boxOf(catalog)).y).toBeLessThan((await boxOf(search)).y);
    await openCatalogFromSlot(page,'gpu');
    await expect(discovery.getByRole('heading')).toHaveCount(1);
    await expect(alternative).toHaveCount(1);
    expect((await boxOf(alternative)).height).toBeLessThanOrEqual(1);
    await expect(search).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await page.getByRole('button',{name:'Ver todo el catálogo',exact:true}).press('Enter');
    await expect(catalog).toBeVisible();
    await expect(discovery.getByRole('heading')).toHaveCount(0);
    await expect(search).toBeFocused();
    expect(await slots.allTextContents()).toEqual(before);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
});

test('cerrar queda antes que vaciar y conserva las fichas al 200% de texto',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    await openCatalog(page);
    await openDetails(page.locator('#real-parts .real-card-more').first());
    const card=page.locator('#real-parts .real-compare-toggle').first();
    const jump=page.locator('#real-compare-jump');
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await card.press('Enter');
    await jump.press('Enter');
    const panel=page.getByRole('region',{name:/Comparación técnica/});
    const close=panel.getByRole('button',{name:'Cerrar',exact:true});
    const clear=panel.getByRole('group',{name:'Gestionar fichas comparadas'}).getByRole('button',{name:'Vaciar comparación',exact:true});
    await expect(close).toHaveAccessibleDescription('Conserva las fichas marcadas.');
    const a=await close.boundingBox(),b=await clear.boundingBox();
    expect(a.height).toBeGreaterThanOrEqual(44);
    expect(a.y+a.height).toBeLessThan(b.y);
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await close.press('Enter');
    await expect(panel).toBeHidden();
    await expect(card).toBeFocused();
    await expect(card).toHaveAttribute('aria-pressed','true');
    await jump.press('Enter');
    await clear.press('Enter');
    await expect(card).toHaveAttribute('aria-pressed','false');
    await expect(page.locator('#real-search')).toBeFocused();
    expect(await slots.allTextContents()).toEqual(before);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
});

test('las fichas conservan los datos técnicos completos separados de sus acciones',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const search=page.locator('#real-search');
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await openCatalog(page);
    for(const [query,rows] of [['100-100001015BOX',[['Socket','AM5'],['Núcleos','6'],['TDP','65 W']]],['ROG-LOKI-1000P-SFX-L-GAMING',[['Formato','SFX-L'],['Longitud','125 mm']]]]){
      await search.fill(query);
      const card=page.locator('#real-parts .real-card');
      await expect(card).toHaveCount(1);
      const spec=card.getByRole('group',{name:'Especificaciones',exact:true});
      await expect(spec).toBeVisible();
      await expect(spec.getByText('Especificaciones',{exact:true})).toHaveCount(0);
      for(const [label,value] of rows)await expect(specValue(spec,label)).toHaveText(value);
      const actions=await card.locator('.real-card-actions').first().boundingBox();
      const specs=await spec.boundingBox();
      expect(actions.y).toBeGreaterThan(specs.y+specs.height);
      expect(await spec.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
    expect(await slots.allTextContents()).toEqual(before);
  }
});

test('el catálogo marca la pieza seleccionada junto al modelo y actualiza la etiqueta',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#catalogo-real');
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const search=page.locator('#real-search');
    const card=page.locator('#real-parts article').first();
    const status=card.locator('.real-candidate-badge');
    const choose=card.locator('.real-select');
    const slots=page.locator('#real-build-slots .real-slot-model');
    const original=await slots.allTextContents();
    await search.fill('DUAL-RTX5070-O12G');
    await expect(status).toHaveText('En tu montaje');
    await expect(status).toBeVisible();
    await expect(choose).toHaveAttribute('aria-pressed','true');
    const b=await status.boundingBox(),title=await card.locator('h3').boundingBox();
    const specs=await card.locator('.real-card-specs').boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(title.y+title.height);
    expect(b.y+b.height).toBeLessThanOrEqual(specs.y);
    await search.fill('Gigabyte Radeon RX 9070');
    await expect(status).toBeHidden();
    await expect(choose).toHaveAttribute('aria-pressed','false');
    await choose.press('Enter');
    await expect(status).toBeVisible();
    await expect(status).toHaveText('En tu montaje');
    await expect(choose).toBeFocused();
    await expect(choose).toHaveAttribute('aria-pressed','true');
    await search.fill('DUAL-RTX5070-O12G');
    await expect(status).toBeHidden();
    await choose.press('Enter');
    expect(await slots.allTextContents()).toEqual(original);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
});

test('la vista previa distingue comparar, cerrar y aplicar aun con texto ampliado',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await openPresets(page);
  const toggle=page.locator('#real-preset-preview-toggle'),preview=page.locator('#real-preset-preview');
  const models=page.locator('#real-build-slots .real-slot-model');
  const before=await models.allTextContents();
  await expect(toggle).toHaveAccessibleName('Ver qué cambiaría');
  await expect(toggle).toHaveAccessibleDescription('Compara sin cambiar tus piezas.');
  await toggle.press('Enter');
  const choose=preview.getByRole('combobox',{name:'Ejemplo para comparar'});
  await page.keyboard.press('Tab');
  await expect(choose).toBeFocused();
  await choose.selectOption('am5');
  const apply=preview.getByRole('button',{name:'Usar este PC',exact:true});
  const close=preview.getByRole('button',{name:'Cerrar vista previa',exact:true});
  await expect(apply).toBeDisabled();
  await choose.selectOption('sff');
  await expect(apply).toBeEnabled();
  expect(await apply.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(await close.evaluate(el=>getComputedStyle(el).backgroundColor));
  expect(await preview.evaluate(el=>[...el.querySelectorAll('summary, button')].every(c=>c.offsetHeight>=44&&c.scrollWidth<=c.clientWidth+1))).toBe(true);
  await apply.focus();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await close.press('Enter');
  await expect(toggle).toBeFocused();
  const firstExample=presetButton(page,'Gaming 1080p · AM4');
  expect((await boxOf(toggle)).y).toBeLessThan((await boxOf(firstExample)).y);
  await page.keyboard.press('Tab');
  await expect(firstExample).toBeFocused();
  expect(await models.allTextContents()).toEqual(before);
});

test('la vista previa separa tu pieza de la del ejemplo sin cargar el montaje',anchoPropio,async ({page})=>{
  for(const [width,stacked] of [[320,true],[390,true],[1440,false]]){
    await page.setViewportSize({width,height:800});
    // Otra URL por vuelta: con el mismo hash no se recarga y la ventana seguiría abierta.
    await page.goto(url+'/?ancho='+width+'#real-builder');
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    await openPresets(page);
    const toggle=page.locator('#real-preset-preview-toggle');
    const slots=page.locator('#real-build-slots .real-slot-model');
    const original=await slots.allTextContents();
    await toggle.press('Enter');
    const preview=page.locator('#real-preset-preview');
    await preview.getByRole('combobox',{name:'Ejemplo para comparar'}).selectOption('sff');
    const list=preview.getByRole('list',{name:'Piezas que cambiarían'});
    await expect(list.getByRole('listitem')).toHaveCount(5);
    const box=list.getByRole('listitem').filter({hasText:'Cooler Master MasterBox NR200'});
    const current=box.locator('[data-side=current]'),target=box.locator('[data-side=example]');
    await expect(current.getByText('Tu pieza',{exact:true})).toBeVisible();
    await expect(current.locator('.real-preset-preview-model')).toHaveText('be quiet! Pure Base 501 DX negra');
    await expect(target.getByText('Con el ejemplo',{exact:true})).toBeVisible();
    await expect(target.locator('.real-preset-preview-model')).toContainText('Cooler Master MasterBox NR200');
    // La lista se vuelve a pintar al llegar los precios: se mide hasta tener las dos cajas.
    await expect(async ()=>{
      const a=await current.boundingBox(),b=await target.boundingBox();
      expect(a&&b).toBeTruthy();
      if(stacked)expect(b.y).toBeGreaterThanOrEqual(a.y+a.height);
      else expect(b.x).toBeGreaterThanOrEqual(a.x+a.width);
    }).toPass({timeout:5000});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await preview.getByRole('button',{name:'Cerrar vista previa',exact:true}).press('Enter');
    await expect(toggle).toBeFocused();
    expect(await slots.allTextContents()).toEqual(original);
  }
});

test('la cabecera integra el buscador y el chip de filtro eliminable al ampliar texto',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url);
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const brand=page.getByRole('link',{name:'PiezaClave, inicio',exact:true});
    const searchBox=page.locator('#real-quick-search-input');
    const c=await brand.boundingBox(), s=await searchBox.boundingBox();
    for(const box of [c,s]){
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x+box.width).toBeLessThanOrEqual(width);
    }
    if(width<780)expect(s.y).toBeGreaterThanOrEqual(c.y+c.height);
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await page.locator('header .site-links a').last().focus(); await page.keyboard.press('Tab'); await expect(searchBox).toBeFocused();
    await page.locator('#real-slot-gpu').click();
    await expect(page.locator('#real-quick-filter-chip')).toBeVisible();
    await expect(page.locator('#real-quick-filter-label')).toHaveText('Tarjeta gráfica');
    await expect(page.locator('#real-quick-search-results .real-quick-item').first()).toBeVisible();
    await page.locator('#real-quick-filter-clear').click();
    await expect(page.locator('#real-quick-filter-chip')).toBeHidden();
    await expect(searchBox).toBeFocused();
    expect(await slots.allTextContents()).toEqual(before);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
});

test('cargar un ejemplo reúne la confirmación y deshacer, incluso con texto ampliado',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await expect(page.locator('#real-preset-status')).toHaveText('');
  await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
  await openPresets(page);
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    const area=page.locator('.real-builder-presets');
    const card=area.getByRole('button',{name:'Compacto · Mini-ITX',exact:true});
    const panel=area.locator('.real-preset-feedback');
    const feedback=panel.getByRole('status');
    const undo=panel.getByRole('button',{name:'Recuperar mi montaje anterior',exact:true});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await expect(undo).toBeHidden();
    await card.press('Enter');
    await expect(feedback).toHaveText('Ejemplo cargado: Compacto · Mini-ITX.');
    await expect(undo).toBeVisible();
    const r=await undo.boundingBox();
    expect(r.height).toBeGreaterThanOrEqual(44);
    expect(r.x+r.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await slots.allTextContents()).not.toEqual(before);
    await undo.press('Enter');
    await expect(feedback).toHaveText('Montaje anterior recuperado.');
    await expect(undo).toBeHidden();
    await expect(card).toBeFocused();
    expect(await slots.allTextContents()).toEqual(before);
  }
});

test('la entrada al catálogo muestra el alcance y lleva directamente a la búsqueda',anchoPropio,async ({page})=>{
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#catalogo-real');
    await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await expect(page).toHaveURL(/#catalogo-real$/);
    const intro=page.locator('#catalogo-real');
    const heading=intro.getByRole('heading',{name:'Catálogo de piezas',exact:true});
    const coverage=intro.locator('#real-coverage');
    await expect(heading).toBeVisible();
    await expect(coverage).toHaveText(realProducts.length+' fichas documentadas · '+realBrands.length+' marcas');
    await expect(intro.locator('p')).toHaveCount(1);
    const search=page.getByRole('searchbox',{name:'Buscar por modelo o referencia',exact:true});
    await search.fill('RTX 5070');
    await expect(page.locator('#real-parts article').first()).toContainText('RTX 5070');
    await expect(page.locator('#real-parts article').first()).toContainText('Sin precio verificado');
    expect(await intro.evaluate(el=>[...el.querySelectorAll('h2,p')].every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await slots.allTextContents()).toEqual(before);
  }
});

for(const [width,scale] of [[320,100],[390,200],[1280,100],[1440,200]]){
  test('las medidas se abren en su propia ventana y devuelven el foco a '+width+'px, '+scale+'%',anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:'+scale+'% !important} body {font-family:monospace !important}'});
    const trigger=page.locator(reviewTriggers.clearances);
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    expect(before).toHaveLength(8);
    expect((await boxOf(trigger)).height).toBeGreaterThanOrEqual(44);
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#dc-modal-title')).toHaveText('Espacio en caja');
    const dimensions=page.getByRole('list',{name:'Medidas de la caja',exact:true});
    await expect(dimensions).toBeVisible();
    await expect(dimensions).toHaveAccessibleDescription(/Márgenes nominales/);
    await expect(page.locator('#real-saved-title')).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await page.keyboard.press('Escape');
    await expect(dimensions).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await slots.allTextContents()).toEqual(before);
  });

}

for(const [width,scale] of [[320,100,false],[390,200,false],[1280,100,true],[1440,200,false]]){
  test('el acceso a comparar ejemplos aprovecha el ancho a '+width+'px, '+scale+'%',anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:'+scale+'% !important} body {font-family:monospace !important}'});
    await openPresets(page);
    // En su ventana, el título «Montajes de ejemplo» pasa a la barra fija.
    const heading=page.locator('#dc-modal-bar');
    const toggle=page.locator('#real-preset-preview-toggle');
    const preview=page.locator('#real-preset-preview');
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await expect(page.locator('#dc-modal-title')).toHaveText('Montajes de ejemplo');
    const h=await heading.boundingBox(), b=await toggle.boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(h.y+h.height);
    expect(b.height).toBeGreaterThanOrEqual(44);
    await toggle.press('Enter');
    const open=await preview.boundingBox(), cards=await page.locator('.real-preset-controls').boundingBox();
    expect(Math.abs(open.width-cards.width)).toBeLessThan(2);
    await preview.getByRole('combobox',{name:'Ejemplo para comparar'}).selectOption('sff');
    await expect(preview.getByRole('list',{name:'Piezas que cambiarían'})).toBeVisible();
    await preview.getByRole('button',{name:'Cerrar vista previa',exact:true}).press('Enter');
    await expect(toggle).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await slots.allTextContents()).toEqual(before);
  });
}

for(const [width,scale,cols] of [[320,100,2],[320,200,1],[900,100,2],[1280,100,4],[1440,200,2]]){
  test('el montaje deja espacio al modelo a '+width+'px, '+scale+'%',anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:'+scale+'% !important} body {font-family:monospace !important}'});
    const slots=page.getByRole('list',{name:'Piezas de mi PC',exact:true});
    const cards=slots.locator('.real-slot');
    const before=await cards.locator('.real-slot-model').allTextContents();
    expect(before).toHaveLength(8);
    expect(await slots.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(cols);
    expect(await cards.evaluateAll(els=>els.every(el=>el.offsetHeight>=44&&el.scrollWidth<=el.clientWidth+1&&el.querySelector('.real-slot-model').scrollWidth<=el.querySelector('.real-slot-model').clientWidth+1))).toBe(true);
    const gpu=slots.locator('.real-slot[data-type=gpu]');
    await openCatalogFromSlot(page,gpu);
    await page.getByRole('link',{name:'Volver a mi PC',exact:true}).press('Enter');
    await expect(gpu).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await cards.locator('.real-slot-model').allTextContents()).toEqual(before);
  });
}

for(const [width,scale,beside] of [[320,100,false],[390,200,false],[1440,100,true],[1440,200,false]]){
  test('las acciones de Tus piezas comparten fila cuando caben a '+width+'px, '+scale+'%',anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#catalogo-real');
    await page.addStyleTag({content:'html {font-size:'+scale+'% !important} body {font-family:monospace !important}'});
    await page.locator('#real-search').focus();
    await expect(page.locator('#real-coverage')).toBeVisible();
    await openSummary(page);
    const row=page.locator('#real-summary .real-summary-row').first();
    const actions=row.locator('.real-summary-actions');
    const change=actions.locator('.real-summary-alternatives');
    const price=actions.locator('button').nth(1);
    const amazon=actions.locator('.real-amazon-action');
    const remove=actions.locator('.real-summary-remove');
    const maker=actions.getByRole('link',{name:/Ficha oficial/});
    const bounds=await Promise.all([change,price,amazon,remove,maker].map(el=>el.boundingBox()));
    if(!beside)expect(bounds[1].y).toBeGreaterThanOrEqual(bounds[0].y+bounds[0].height);
    for(let i=0;i<bounds.length;i++)for(let j=i+1;j<bounds.length;j++)expect(apart(bounds[i],bounds[j])).toBe(true);
    for(const box of bounds)expect(box.height).toBeGreaterThanOrEqual(44);
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    expect(before).toHaveLength(8);
    await change.press('Enter');
    await expect(page.locator('#real-search')).toBeFocused();
    await page.locator('#real-replace-back').and(page.getByRole('link',{name:'Volver a tus piezas',exact:true})).press('Enter');
    await expect(change).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await slots.allTextContents()).toEqual(before);
  });
}

for(const [width,scale] of [[320,200],[1440,100]]){
  test('volver de alternativas devuelve a la acción de la pieza a '+width+'px, '+scale+'%',anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:'+scale+'% !important} body {font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    await openSummary(page);
    const summaryGpu=page.getByRole('button',{name:'Buscar alternativas para Tarjeta gráfica',exact:true});
    await summaryGpu.press('Enter');
    const search=page.locator('#real-search');
    await search.fill('RTX 5070');
    // La búsqueda vuelve a renderizar las fichas del resumen.
    const back=page.locator('#real-replace-back').and(page.getByRole('link',{name:'Volver a tus piezas',exact:true}));
    await expect(back).toHaveAttribute('href','#real-summary-title');
    await back.press('Enter');
    await expect(summaryGpu).toBeFocused();
    expect(await summaryGpu.evaluate(el=>(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect().bottom<=el.getBoundingClientRect().top+1)).toBe(true);
    await expect(search).toHaveValue('RTX 5070');
    const gpu=page.locator('#real-build-slots .real-slot[data-type=gpu]');
    await openCatalogFromSlot(page,gpu);
    await expect(back).toBeHidden();
    await expect(search).toHaveValue('RTX 5070');
    await page.getByRole('link',{name:'Volver a mi PC',exact:true}).press('Enter');
    await expect(gpu).toBeFocused();
    expect(await slots.allTextContents()).toEqual(before);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  });
}

test('el foco en Tus piezas se conserva cuando los precios llegan tarde',async ({page})=>{
  let release;
  const held=new Promise(resolve=>{release=resolve;});
  await page.route('**/price-data.js*',async route=>{await held;await route.continue();});
  await page.goto(url+'/#real-builder');
  await openSummary(page);
  const button=page.locator('#real-summary-alternatives-ram');
  await button.focus();
  const before=await button.elementHandle();
  release();
  // Al llegar los precios la lista se pinta de nuevo: el botón es otro y sigue enfocado.
  await page.waitForFunction(element=>!element.isConnected,before);
  await expect(button).toBeFocused();
});

for(const [width,scale,link] of [[320,200,'#real-dock-back'],[1440,100,'#real-replace-back']]){
  test('otra pieza conserva el regreso a Tus piezas a '+width+'px, '+scale+'%',anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    await page.addStyleTag({content:'html {font-size:'+scale+'% !important} body {font-family:monospace !important}'});
    const slots=page.locator('#real-build-slots .real-slot-model');
    const before=await slots.allTextContents();
    expect(before).toHaveLength(8);
    await openSummary(page);
    const summaryGpu=page.locator('#real-summary-alternatives-gpu');
    const summaryRam=page.locator('#real-summary-alternatives-ram');
    await summaryGpu.press('Enter');
    const search=page.locator('#real-search');
    await search.fill('RTX 5070');
    await openPieceJump(page);
    await page.locator('#real-replace-target').selectOption('ram');
    await page.locator('#real-replace-jump button').press('Enter');
    await expect(search).toBeFocused();
    await expect(page.locator('#real-replace-title')).toContainText('RAM');
    await search.fill('DDR5');
    const back=page.locator(link);
    await expect(back).toHaveAccessibleName('Volver a tus piezas');
    await expect(back).toHaveAttribute('href','#real-summary-title');
    await back.press('Enter');
    await expect(summaryRam).toBeFocused();
    await expect(page).toHaveURL(/#real-summary-title$/);
    expect(await summaryRam.evaluate(el=>(document.querySelector('#dc-modal-bar:not([hidden])')??document.querySelector('.real-entry-links')).getBoundingClientRect().bottom<=el.getBoundingClientRect().top+1)).toBe(true);
    await expect(search).toHaveValue('DDR5');
    await summaryGpu.press('Enter');
    await expect(search).toHaveValue('RTX 5070');
    const mainGpu=page.locator('#real-slot-gpu');
    await openCatalogFromSlot(page,mainGpu);
    await expect(page.locator('#real-dock-back')).toHaveAccessibleName('Volver a mi pieza');
    await expect(page.locator('#real-dock-back')).toHaveAttribute('href','#real-slot-gpu');
    expect(await slots.allTextContents()).toEqual(before);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  });
}

test('un clic sin datos táctiles también abre alternativas sin teclado en móvil',async ({page,isMobile})=>{
  test.skip(!isMobile,'Requiere navegador táctil');
  await page.goto(url+'/#real-builder');
  const label=page.locator('#real-search-visible-label'), search=page.locator('#real-search');
  const slots=page.locator('#real-build-slots .real-slot-model');
  const before=await slots.allTextContents();
  await openCatalogFromSlot(page,'gpu','dispatch');
  await expect(label).toBeFocused();
  await expect(search).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(search).toBeFocused();
  await search.fill('RTX 5070');
  await openPieceJump(page);
  await page.locator('#real-replace-target').selectOption('ram');
  await page.locator('#real-replace-jump button').dispatchEvent('click',{button:0,detail:0});
  await expect(label).toBeFocused();
  await expect(page.locator('#real-replace-title')).toContainText('RAM');
  await openSummary(page);
  await page.locator('#real-summary-alternatives-gpu').dispatchEvent('click',{button:0,detail:1,pointerType:'mouse'});
  await expect(label).toBeFocused();
  await expect(search).toHaveValue('RTX 5070');
  await search.tap();
  await expect(search).toBeFocused();
  expect(await slots.allTextContents()).toEqual(before);
});

for(const [width,scale,beside] of [[320,100,false],[390,100,true],[390,200,false]]){
  test('el selector móvil deja más sitio a las tarjetas a '+width+'px, '+scale+'%',anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto(url+'/#real-builder');
    if(scale===200)await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    await openCatalogFromSlot(page,'gpu');
    const other=page.locator('#real-replace-switch-toggle');
    // Las dos medidas a la vez: la página se recoloca al abrir el catálogo.
    const [a,b]=await page.evaluate(()=>['#real-replace-switch-toggle','#real-advanced-toggle'].map(id=>document.querySelector(id).getBoundingClientRect().toJSON()));
    if(beside){
      expect(a.y).toBeCloseTo(b.y,0);
      expect(b.x).toBeGreaterThan(a.x+a.width);
    }else expect(b.y).toBeGreaterThanOrEqual(a.y+a.height);
    const cards=page.locator('#real-parts article');
    // Las tarjetas se repintan al terminar de cargar el catálogo: se mide cuando están.
    await expect.poll(async()=>{
      const boxes=await Promise.all([cards.nth(0).boundingBox(),cards.nth(1).boundingBox()]);
      return boxes.every(Boolean)&&apart(boxes[0],boxes[1]);
    }).toBe(true);
    await expect.poll(()=>cards.first().evaluate(el=>parseFloat(getComputedStyle(el).paddingInlineStart))).toBeLessThanOrEqual(12);
    // El título enlaza a la ficha como texto (excepción de enlace en línea); el resto son controles táctiles.
    expect(await cards.first().evaluate(el=>[...el.querySelectorAll('button,a')].filter(c=>c.offsetParent&&!c.matches('.part-link')).every(c=>c.offsetHeight>=44&&c.scrollWidth<=c.clientWidth+1))).toBe(true);
    await other.press('Enter');
    expect((await boxOf(other)).width).toBeGreaterThanOrEqual((await boxOf(page.locator('.real-filters'))).width-4);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  });
}

for(const [width,scale] of [[320,200],[390,100],[1440,100]]){
  test('filtros directos sin desplegables a '+width+'px, '+scale+'%',anchoPropio,async ({page,isMobile})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    if(scale===200)await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const pieces=page.locator('#real-build-slots .real-slot-model');
    const before=await pieces.allTextContents();
    expect(before).toHaveLength(8);
    await openCatalogFromSlot(page,'ram');
    await showAdvancedFilters(page);
    const capacity=page.getByRole('radiogroup',{name:'Capacidad mínima de RAM',exact:true});
    const first=capacity.getByRole('radio',{name:'Sin mínimo',exact:true});
    const sixteen=capacity.getByRole('radio',{name:'16 GB+',exact:true});
    const thirtyTwo=capacity.getByRole('radio',{name:'32 GB+',exact:true});
    await expect(first).toBeChecked();
    await expect(capacity.getByRole('combobox')).toHaveCount(0);
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(sixteen).toBeChecked();
    await expect(sixteen).toBeFocused();
    if(isMobile)await thirtyTwo.tap();else await thirtyTwo.check();
    await expect(thirtyTwo).toBeChecked();
    const chip=page.getByRole('button',{name:'Quitar filtro Capacidad de RAM: 32 GB o más'});
    await expect(chip).toBeVisible();
    expect(await capacity.evaluate(el=>[...el.querySelectorAll('label')].every(label=>{
      const span=label.querySelector('span'), rect=label.getBoundingClientRect();
      return rect.width>=44&&rect.height>=44&&rect.right<=innerWidth&&span.scrollWidth<=span.clientWidth+1;
    }))).toBe(true);
    await openCatalogFromSlot(page,'ssd');
    await showAdvancedFilters(page);
    await expect(page.getByRole('radiogroup',{name:'Interfaz de almacenamiento',exact:true})).toBeVisible();
    await expect(capacity).toBeHidden();
    await openCatalogFromSlot(page,'ram');
    await expect(thirtyTwo).toBeChecked();
    await chip.press('Enter');
    await expect(first).toBeChecked();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await pieces.allTextContents()).toEqual(before);
  });
}

for(const [width,scale] of [[320,200],[390,100],[1440,100],[1440,200]]){
  test('compatibilidad directa en '+width+'px, '+scale+'%',anchoPropio,async ({page,isMobile})=>{
    await page.setViewportSize({width,height:800});
    await page.goto(url+'/#real-builder');
    if(scale===200)await page.addStyleTag({content:'html {font-size:200% !important} body {font-family:monospace !important}'});
    const pieces=page.locator('#real-build-slots .real-slot-model');
    const before=await pieces.allTextContents();
    await openCatalogFromSlot(page,'gpu');
    await showAdvancedFilters(page);
    const group=page.getByRole('radiogroup',{name:'Compatibilidad con mi montaje',exact:true});
    await expect(group.getByRole('combobox')).toHaveCount(0);
    const warn=group.getByRole('radio',{name:'Sin conflictos',exact:true});
    const strict=group.getByRole('radio',{name:'Sin conflictos ni avisos',exact:true});
    await expect(warn).toBeChecked();
    if(isMobile)await strict.tap();else await strict.check();
    await expect(strict).toBeChecked();
    if(width===1440&&scale===100){
      expect(await group.evaluate(el=>{
        const box=el.previousElementSibling.getBoundingClientRect(), current=el.getBoundingClientRect();
        return box.right<current.left&&Math.abs(box.bottom-current.bottom)<2;
      })).toBe(true);
    }
    expect(await group.evaluate(el=>[...el.querySelectorAll('label')].every(label=>{
      const rect=label.getBoundingClientRect();
      return rect.width>=44&&rect.height>=44&&rect.right<=innerWidth;
    }))).toBe(true);
    await openCatalogFromSlot(page,'ssd');
    await showAdvancedFilters(page);
    await expect(warn).toBeChecked();
    await openCatalogFromSlot(page,'gpu');
    await expect(strict).toBeChecked();
    await strict.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(warn).toBeChecked();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await pieces.allTextContents()).toEqual(before);
  });
}

for(const [width,scale,beside] of [[390,100,false],[1440,100,true],[1440,200,false]]){
  test(`recuento junto a compatibilidad a ${width}px, ${scale}%`,anchoPropio,async ({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto(url+'/#catalogo-real');
    if(scale===200)await page.addStyleTag({content:'html{font-size:200% !important} body{font-family:monospace !important}'});
    await page.locator('#real-search').focus();
    await expect(page.locator('#real-coverage')).toBeVisible();
    const pieces=page.locator('#real-build-slots .real-slot-model');
    const before=await pieces.allTextContents();
    await openCatalogFromSlot(page,'gpu');
    const bar=page.locator('.real-results-bar');
    const active=page.getByRole('list',{name:'Filtros activos 1',exact:true});
    const chip=active.getByRole('button',{name:/Quitar filtro Compatibilidad/});
    await expect(chip).toBeVisible();
    const [barBox,chipBox]=await Promise.all([bar.boundingBox(),chip.boundingBox()]);
    if(beside){
      expect(barBox.x+barBox.width).toBeLessThan(chipBox.x);
      expect(Math.abs(barBox.y+barBox.height/2-chipBox.y-chipBox.height/2)).toBeLessThan(3);
    }else expect(apart(barBox,chipBox)).toBe(true);
    expect(chipBox.height).toBeGreaterThanOrEqual(44);
    const search=page.locator('#real-search');
    await search.fill('piezaclave-prueba-sin-coincidencias-305');
    await expect(bar).toHaveAttribute('data-empty','');
    await expect(page.getByRole('button',{name:'Borrar solo la búsqueda',exact:true})).toBeVisible();
    expect((await boxOf(bar)).y).toBeLessThan((await boxOf(page.locator('#real-active-filters'))).y);
    await page.getByRole('button',{name:'Borrar solo la búsqueda',exact:true}).press('Enter');
    await chip.press('Enter');
    await expect(active).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await pieces.allTextContents()).toEqual(before);
  });
}

test('montar desde cero permite cancelar, recuperar y guardar una sola pieza',async ({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto(url);
  const start=page.locator('#start-empty'), slots=page.locator('#real-build-slots .real-slot-model');
  const original=await slots.allTextContents();
  const confirm=page.locator('#start-confirm'),results=page.locator('#real-quick-search-results');
  const guide=page.locator('#guided');
  // Con el ejemplo sin tocar no pregunta y abre el primer paso.
  await start.click();
  await expect(confirm).toBeHidden();
  await expect(slots).toHaveText(Array(8).fill('Sin elegir'));
  await expect(guide.getByRole('heading',{name:'Elige el procesador'})).toBeVisible();
  // Sin ofertas vigentes, quedan todas las piezas del buscador.
  await guide.getByRole('button',{name:'Ver todas las opciones'}).click();
  await expect(page.locator('#real-quick-filter-label')).toHaveText('Procesador');
  await expect(results.locator('.real-quick-item').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#undo-empty').click();
  await expect(slots).toHaveText(original);
  // Con una pieza cambiada sí pregunta.
  await openCatalogFromSlot(page,'cpu','click');
  await page.locator('button[data-real-id]:not([aria-pressed="true"])').first().click();
  const own=await slots.allTextContents();
  expect(own).not.toEqual(original);
  await start.click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(slots).toHaveText(own);
  for(const recover of [true,false]){
    await start.click();
    await page.locator('#start-confirm [value="empty"]').click();
    await expect(guide).toBeVisible();
    await closeModal(page);
    await expect(slots).toHaveText(Array(8).fill('Sin elegir'));
    await expect(page.locator('#real-builder-health')).toHaveText('Montaje incompleto');
    if(recover){
      await page.locator('#undo-empty').click();
      await expect(slots).toHaveText(own);
    }
  }
  await openCatalogFromSlot(page,'cpu','click');
  await expect(page.locator('#real-replace-compare')).toBeHidden();
  await page.locator('button[data-real-id]').first().click();
  await expect(slots.first()).not.toHaveText('Sin elegir');
  const cpu=await slots.first().innerText();
  await page.locator('#real-saved-jump').click();
  await page.locator('#real-saved-name').fill('Borrador');
  await page.locator('#real-saved-name').press('Enter');
  await page.reload();
  await expect(slots).toHaveText([cpu,...Array(7).fill('Sin elegir')]);
  await expect(page.locator('#real-saved-list')).toContainText('Borrador');
});

test('la portada ofrece tres formas de empezar y se recoge con un montaje propio',async ({page,isMobile})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto(url);
  const cover=page.locator('#builder-cover'),ways=cover.locator('.start-way'),example=page.locator('#real-builder-identity');
  await expect(ways.getByRole('heading')).toHaveText(['Tengo un presupuesto','Quiero jugar a algo concreto','Prefiero elegir las piezas']);
  // El nombre del ejemplo comparte línea con el título salvo en 320 px, donde no cabe.
  if(page.viewportSize().width>320){
    const title=await page.locator('#real-builder-parts-title').boundingBox(),name=await example.boundingBox();
    expect(Math.abs(title.y+title.height/2-name.y-name.height/2)).toBeLessThan(6);
  }
  await expect(example).toHaveText(/^Ejemplo:/);
  const budgets=cover.locator('.start-budgets a');
  await expect(budgets).toHaveCount(5);
  for(const link of await budgets.all()){
    expect((await page.request.get(url+await link.getAttribute('href'))).status()).toBe(200);
    // Con ratón son enlaces de texto; al tacto conservan 44 px.
    expect((await boxOf(link)).height).toBeGreaterThanOrEqual(isMobile?44:24);
  }
  // Los importes abren la misma ventana que escribir una cantidad.
  await expect(page.locator('#start-budget')).toBeHidden();
  await budgets.nth(1).click();
  await expect(page.locator('#budget-start')).toBeVisible();
  await expect(page.locator('#budget-start').getByLabel('¿Cuánto quieres gastar?')).toHaveValue(/^1\.?000/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#budget-start')).toBeHidden();
  // Vaciar no recoge la portada: quien está en blanco aún puede cambiar de idea.
  await page.locator('#start-empty').click();
  await closeModal(page);
  await expect(example).toHaveText(/0 de 8 piezas/);
  await expect(cover).not.toHaveClass(/compact/);
  await openCatalogFromSlot(page,'cpu','click');
  await page.locator('button[data-real-id]').first().click();
  await expect(cover).toHaveClass(/compact/);
  await page.reload();
  await expect(cover).toHaveClass(/compact/);
  await expect(budgets.first()).toBeHidden();
  await page.locator('#start-budget').click();
  await expect(page.locator('#budget-start').getByLabel('¿Cuánto quieres gastar?')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-empty')).toBeVisible();
  await expect(page.locator('#cover-tool-fps')).toBeVisible();
  await usePreset(page,page.locator('[data-real-preset="am4"]'),'click');
  await expect(example).toHaveText(/^Ejemplo:/);
  await expect(budgets.first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
});

test('la segunda unidad se añade, se cambia y se quita dentro de la tarjeta del disco',async ({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto(url);
  const cell=page.locator('#real-build-slots>li').filter({has:page.locator('#real-slot-ssd')});
  const add=cell.locator('#real-ssd2-add'),active=cell.locator('#real-ssd2-active');
  await expect(add).toHaveText('Añadir 2.ª unidad');
  const disk=await cell.locator('#real-slot-ssd').boundingBox(),box=await add.boundingBox();
  expect(Math.abs(box.x-disk.x)).toBeLessThan(2);
  expect(Math.abs(box.width-disk.width)).toBeLessThan(2);
  expect(Math.abs(disk.y+disk.height-box.y)).toBeLessThan(2);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await add.click();
  // Las fichas se repintan al terminar de cargar y un clic a medias se pierde: se repite.
  await expect(async ()=>{
    await page.locator('#real-parts button[data-real-id]').first().click();
    await expect(active).toBeVisible({timeout:2000});
  }).toPass();
  await expect(add).toBeHidden();
  await expect(page.locator('#real-build-slots .real-slot')).toHaveCount(8);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
  await active.getByRole('button',{name:'Quitar 2.ª unidad de almacenamiento'}).click();
  await expect(add).toBeFocused();
});

test('la portada carga los recursos propios y muestra las ocho categorías sin solapar los controles',async ({page})=>{
  const assets=new Map();
  page.on('response',response=>{
    const path=new URL(response.url()).pathname;
    if(path.endsWith('.svg')||path.endsWith('.webp')||path.endsWith('.woff2'))assets.set(path,response.status());
  });
  await page.goto(url);
  await page.evaluate(()=>document.fonts.ready);
  const drawings=page.viewportSize().width<=375?'/piezas-movil.webp':'/piezas.webp';
  for(const path of ['/logo.svg','/logo-wordmark.svg',drawings,'/manrope.woff2'])expect(assets.get(path),path).toBe(200);
  const slots=page.locator('.real-slot');
  await expect(slots).toHaveCount(8);
  const positions=await slots.evaluateAll(cards=>cards.map(card=>getComputedStyle(card,'::after').backgroundPosition));
  expect(new Set(positions).size).toBe(8);
  const start=page.locator('#start-empty'),examples=page.locator('.builder-cover a[href="#real-presets-title"]');
  for(const control of [start,examples]){
    const box=await control.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width);
  }
  await examples.click();
  await expect(page.locator('#dc-modal-title')).toHaveText('Montajes de ejemplo');
  await expect(presetButton(page,'Gaming 1080p · AM4')).toBeInViewport();
});

test('el presupuesto personal recuerda cada pieza y separa los importes de las ofertas',async ({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto(url+'/#personal-budget');
  await openDetails(page.locator('#personal-own'));
  const field=type=>page.locator('#personal-'+type);
  await field('limit').fill('100');
  await field('cpu').fill('99,99');
  await field('gpu').fill('0');
  await expect(field('count')).toContainText('Faltan 6 piezas');
  await expect(field('total')).toHaveText(/^Te quedan 0,01/);
  await field('ram').fill('-1');
  await expect(field('ram')).toHaveAttribute('aria-invalid','true');
  await field('ram').fill('0.02');
  await expect(field('total')).toHaveText(/^Te pasas 0,01/);
  await expect(page.locator('#real-build-price')).toContainText(/Total no disponible|Total: /);
  await page.reload();
  await expect(field('cpu')).toHaveValue('99,99');
  await usePreset(page,page.locator('[data-real-preset="am4"]'),'click');
  await expect(field('cpu')).toHaveValue('');
  await openPresets(page);
  await page.locator('#real-preset-undo').click();
  await expect(field('cpu')).toHaveValue('99,99');
  await openBudget(page);
  for(const type of ['board','ssd','psu','case','cooler'])await field(type).fill('0');
  await expect(field('margin')).toHaveText(/^Total: 100,01/);
  await openReview(page,'saved');
  await page.fill('#real-saved-name','Base');
  await page.press('#real-saved-name','Enter');
  await usePreset(page,page.locator('[data-real-preset="sff"]'),'click');
  await page.getByRole('button',{name:'Comparar con mi montaje actual: Base',exact:true}).click();
  await expect(page.locator('#real-diff-target')).toHaveValue('saved:base');
  await expect(field('comparison')).toBeVisible();
  await expect(field('comparison')).toContainText('Faltan importes');
  await openBudget(page);
  for(const type of ['board','psu','case','cooler'])await field(type).fill('1');
  await field('ram').fill('0,02');
  await openReview(page,'saved');
  await expect(field('comparison')).toContainText('B cuesta 4,00');
  await expect(field('comparison')).toContainText('menos que A');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
  page.once('dialog',dialog=>dialog.accept());
  await openBudget(page);
  await field('clear').click();
  await expect(field('limit')).toHaveValue('');
  await expect(field('total')).toHaveText('Sin precios ahora');
});

test('al cerrar un diálogo el foco vuelve a su botón aunque el catálogo termine de cargar mientras tanto',async ({page})=>{
  // Las cajas llegan con el diálogo ya abierto: las tarjetas se repintan debajo.
  let release;
  const held=new Promise(resolve=>{release=resolve;});
  await page.route('**/real-case-data.js*',async route=>{await held;await route.fallback();});
  await page.goto(url);
  await openCatalog(page);
  const opener=page.locator('#real-parts [data-part-id="ryzen-5600"] .trial-open');
  await inMore(opener);
  await opener.focus();
  await opener.evaluate(el=>{el.dataset.before='1';});
  await opener.press('Enter');
  const dialog=page.locator('#change-trial');
  await expect(dialog).toBeVisible();
  release();
  await expect(page.locator('#real-parts [data-before]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('probar cambio permite cancelar, resolver un conflicto y conservar el presupuesto por modelo',async ({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto(url+'/#personal-budget');
  await openDetails(page.locator('#personal-own'));
  const dialog=page.locator('#change-trial');
  const trial=id=>page.locator('article').filter({has:page.locator('[data-real-id="'+id+'"]')}).locator('.trial-open');
  const openTrial=async id=>(await inMore(trial(id))).click();
  await page.fill('#personal-limit','200');
  await page.fill('#personal-cpu','160');
  await closeModal(page);
  await openCatalog(page);
    await openTrial('ryzen-5600');
  await expect(dialog).toContainText('Conflictos nuevos');
  await expect(dialog).toContainText('sockets distintos');
  await page.fill('#trial-amount','99,90');
  await expect(dialog).toContainText('60,10');
  await page.keyboard.press('Escape');
  await expect(trial('ryzen-5600')).toBeFocused();
  await expect(page.locator('#personal-cpu')).toHaveValue('160,00');
  await page.click('[data-real-id="ryzen-5600"]');
  await expect(page.locator('#personal-cpu')).toHaveValue('');
  await openBudget(page);
  await page.fill('#personal-cpu','99,90');
  await closeModal(page);
  await openCatalogFromSlot(page,'cpu','click');
  await expect(page.locator('.trial-note:visible').first()).toContainText('Resuelve el conflicto');
  await openTrial('ryzen-7600');
  await expect(dialog).toContainText('Conflictos que desaparecerían');
  await expect(page.locator('#trial-amount')).toHaveValue('160,00');
  await page.fill('#trial-amount','-5');
  await expect(page.locator('#trial-apply')).toBeDisabled();
  await page.fill('#trial-amount','205,10');
  await expect(dialog).toContainText('Superas el límite en 5,10');
  await expect(dialog).toContainText('Subtotal manual');
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.click('#trial-apply');
  await expect(page.locator('#real-builder-health')).toHaveText('Todo encaja');
  await expect(page.locator('#personal-cpu')).toHaveValue('205,10');
  await page.click('#real-replace-undo');
  await expect(page.locator('#personal-cpu')).toHaveValue('99,90');
  await expect(page.locator('#real-build-price')).toContainText(/Total no disponible|Total: /);
});

test('los enlaces directos abren su ventana al cargar y al cambiar de ancla',async ({page})=>{
  const windows=[['#real-build-title','Compatibilidad y piezas'],['#real-saved-title','Mis montajes'],['#real-output-title','Compartir'],['#real-presets-title','Montajes de ejemplo'],['#energy','Consumo eléctrico'],['#personal-budget','Mi presupuesto']];
  for(const [hash,title] of windows){
    await page.goto(url+'/?enlace='+hash.slice(1)+hash);
    await expect(page.locator('#dc-modal-title')).toHaveText(title);
    await closeModal(page);
  }
  for(const [hash,title] of windows){
    await page.evaluate(h=>{location.hash=h;},hash);
    await expect(page.locator('#dc-modal-title')).toHaveText(title);
    await closeModal(page);
    await page.evaluate(()=>{location.hash='#real-builder';});
  }
});

test('los enlaces a benchmarks abren el panel en el modo enlazado y lo muestran',async ({page})=>{
  await page.goto(url+'/?benchmarks=cpu#gaming');
  await expect(page.locator('#gaming')).toHaveJSProperty('open',true);
  await expect(page.locator('#cpu-mode')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#cpu-controls')).toBeVisible();
  await expect(page.locator('#gpu-controls')).toBeHidden();
  await expect(page.locator('#dc-modal-title')).toHaveText('Generar PC por juego y FPS');
  await page.goto(url+'/?benchmarks=gpu#gaming');
  await expect(page.locator('#gaming')).toHaveJSProperty('open',true);
  await expect(page.locator('#gpu-mode')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#game-quick')).toBeVisible();
  await expect(page.locator('#cpu-controls')).toBeHidden();
  await expect(page.locator('#dc-modal-title')).toHaveText('Generar PC por juego y FPS');
  await page.goto(url+'/#gaming');
  await expect(page.locator('#gaming')).toHaveJSProperty('open',true);
  await expect(page.locator('#game-quick')).toBeVisible();
  await expect(page.locator('#gpu-controls')).toBeHidden();
  await expect(page.locator('#dc-modal-title')).toHaveText('Generar PC por juego y FPS');
  await closeModal(page);
  await expect(page.locator('#gaming')).toHaveJSProperty('open',false);
});

test('generador gaming por FPS con comparación, aplicación y deshacer',async ({page})=>{
  await page.goto(url+'/#real-builder');
  const panel=page.locator('#gaming');
  const slots=page.locator('#real-build-slots .real-slot-model');
  const original=await slots.allTextContents();
  await openGaming(page);
  await expect(page.locator('#game-answer')).toContainText('145,7');
  await page.locator('#game-metric').selectOption('low');
  await expect(page.locator('#game-answer')).toContainText('Faltan 11,2 FPS');
  await page.locator('#game-title').selectOption({label:'Valorant · ComputerBase 08/2025'});
  await page.locator('#game-target').selectOption('max');
  await page.locator('#game-comparison > summary').click();
  const reference=panel.locator("#game-reference");
  await reference.selectOption({index:1});
  await expect(panel.locator(".gpu-duel thead")).toContainText(await reference.inputValue());
  const file=page.waitForEvent("download");
  await panel.getByRole("button",{name:/Descargar CSV ·/}).click();
  expect((await file).suggestedFilename()).toBe("PiezaClave-FPS.csv");
  await expect(panel.locator('.game-pick')).toContainText('RTX 5090');
  await expect(panel.locator('#game-parts dd')).toHaveCount(8);
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(await slots.allTextContents()).toEqual(original);
  await page.locator('#game-apply').click();
  await expect(page.locator('#real-build-slots')).toContainText('9800X3D');
  await expect(page.locator('#real-build-price')).toContainText(/Total no disponible|Total: /);
  await page.locator('#game-undo').click();
  expect(await slots.allTextContents()).toEqual(original);
});

test('tres juegos muestran su fuente, el objetivo común y la métrica del medio',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openGaming(page);
  await page.selectOption('#game-title',{label:'Marvel Rivals · TechSpot 03/2025'});
  await page.selectOption('#game-target','90');
  await page.locator('#game-more summary').click();
  await page.selectOption('#game-extra-1',{label:'Cyberpunk 2077: Phantom Liberty · Alto · sin RT'});
  await page.selectOption('#game-extra-2',{label:'Hogwarts Legacy · Alto'});
  await expect(page.locator('#game-answer')).toContainText('RTX 5070 Ti');
  await expect(page.locator('#game-results-list a')).toHaveCount(3);
  await expect(page.locator('#game-results-list a').first()).toHaveAttribute('href',/^https:\/\/www\.techspot\.com\//);
  await page.locator('#game-method summary').click();
  await expect(page.locator('#game-source')).toContainText('TechSpot');
  await page.selectOption('#game-metric','low');
  await expect(page.locator('#game-answer')).toContainText('1% low');
  await expect(page.locator('#game-answer')).toContainText('RX 7900 XTX');
  await expect(page.locator('#game-answer')).toContainText('Faltan 19,0 FPS');
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.selectOption('#game-title',{label:'Fortnite · ComputerBase 04/2024'});
  await expect(page.locator('#game-results-list a')).toHaveCount(1);
  await expect(page.locator('#game-source')).toContainText('ComputerBase');
  await expect(page.locator('#game-answer')).toContainText('Percentil');
});

test('gráfica fija, retorno automático y pruebas de KitGuru',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openGaming(page);
  await page.selectOption('#game-gpu','RTX 4070 Super');
  await expect(page.locator('#game-answer')).toContainText('147,9');
  await expect(page.locator('#game-gpu-hint')).toContainText('RX 7800 XT');
  await page.selectOption('#game-title',{label:'Forza Horizon 5 · KitGuru 03/2025'});
  await expect(page.locator('#game-results-list')).toContainText('KitGuru');
  await expect(page.locator('#game-answer')).toContainText('157,5');
  await page.selectOption('#game-title',{label:'Black Myth: Wukong · ComputerBase 06/2025'});
  await expect(page.locator('#game-gpu')).toHaveValue('');
  await expect(page.locator('#game-gpu-hint')).toContainText('Sin datos comunes');
  await page.selectOption('#game-gpu','RTX 5060 Ti 8 GB');
  await expect(page.locator('#game-answer')).toContainText('37,2');
  await page.selectOption('#game-gpu','RTX 5060 Ti 16 GB');
  await expect(page.locator('#game-answer')).toContainText('38,7');
});

test('comparar CPU mantiene la gráfica fija y permite aplicar y recuperar AM4',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openGaming(page);
  const slots=page.locator('#real-build-slots .real-slot-model');
  const original=await slots.allTextContents();
  await page.locator('#cpu-mode').click();
  await page.selectOption('#cpu-gpu',{label:'RTX 5090'});
  await expect(page.locator('#game-answer')).toContainText('+129 FPS');
  const scaling=page.locator('.cpu-scaling');
  await expect(scaling.locator('td button')).toHaveCount(12);
  await scaling.getByRole('button',{name:/RTX 5090 · 4K/}).click();
  await expect(page.locator('#cpu-resolution')).toHaveValue('4K');
  await expect(scaling.locator('[aria-pressed=true]')).toContainText('+0,3 %');
  const cpuDownload=page.waitForEvent('download');
  await scaling.getByRole('button',{name:/Descargar comparación/}).click();
  expect((await cpuDownload).suggestedFilename()).toBe('PiezaClave-CPU.csv');
  await expect(page.locator('#game-answer')).toContainText('+1 FPS');
  await page.selectOption('#cpu-selected',{label:'Ryzen 7 5800X3D'});
  await expect(page.locator('#game-results-list')).toContainText('AM4 y AM5');
  await expect(page.locator('#game-parts')).toContainText('DDR4');
  await expect(page.locator('.cpu-scores tbody tr')).toHaveCount(4);
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.locator('#game-apply').click();
  await expect(page.locator('#real-build-slots')).toContainText('5800X3D');
  await page.locator('#game-undo').click();
  expect(await slots.allTextContents()).toEqual(original);
  await page.locator('#gpu-mode').click();
  await expect(page.locator('#game-answer')).toContainText('145,7');
});

test('la prueba de Intel cambia CPU y placa y limita los ajustes a los medidos',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openGaming(page);
  await page.locator('#cpu-mode').click();
  await page.selectOption('#cpu-series',{label:'Intel Core Ultra y AMD Ryzen'});
  await page.selectOption('#cpu-selected',{label:'Core Ultra 7 265K'});
  await expect(page.locator('#game-parts')).toContainText('Z890');
  await page.selectOption('#cpu-game',{label:'Fortnite'});
  await expect(page.locator('#cpu-resolution')).toBeDisabled();
  await expect(page.locator('#cpu-gpu')).toHaveValue('RTX 4090');
  await page.selectOption('#cpu-selected',{label:'Core i9-14900K'});
  await expect(page.locator('#game-answer')).toContainText('-104 FPS');
  await page.selectOption('#cpu-base',{label:'Core i9-14900K'});
  await expect(page.locator('#game-answer')).toContainText('+104 FPS');
  await page.selectOption('#cpu-selected',{label:'Core i9-14900K'});
  await expect(page.locator('#game-parts')).toContainText('Z790');
  await page.locator('#game-apply').click();
  await expect(page.locator('#real-build-slots')).toContainText('14900K');
  await page.selectOption('#cpu-game',{label:'Valorant'});
  await expect(page.locator('.cpu-scores tbody tr')).toHaveCount(18);
  await expect(page.locator('#game-answer')).toContainText('629,1');
  await expect(page.locator('#game-results-list a')).toHaveAttribute('href',/^https:\/\/chimolog\.co/);
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.selectOption('#cpu-game',{label:'Call of Duty: Warzone (2021)'});
  await expect(page.locator('#game-answer')).toContainText('2021');
  await page.locator('#game-undo').click();
  await expect(page.locator('#real-build-slots')).not.toContainText('14900K');
});

test('presupuesto personal filtra montajes y conserva los precios verificados por separado',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openGaming(page);
  await page.selectOption('#game-profile','3');
  await page.locator('#game-budget summary').click();
  await page.fill('#game-limit','900');
  await expect(page.locator('#game-apply')).toBeDisabled();
  await page.getByLabel(/^GTX 1660 Super ·/).fill('900');
  await page.getByLabel(/^RX 6500 XT ·/).fill('875,50');
  const answer=page.locator('#game-answer');
  await expect(answer).toContainText('RX 6500 XT');
  await expect(answer).toContainText('24,50');
  await page.selectOption('#game-target','max');
  await expect(answer).toContainText('GTX 1660 Super');
  await page.locator('#game-apply').click();
  await expect(page.locator('#real-build-price')).toContainText(/Total no disponible|Total: /);
  await page.locator('#game-undo').click();
  await page.fill('#game-limit','875,49');
  await expect(page.locator('#game-apply')).toBeDisabled();
  await page.locator('#game-clear').click();
  await expect(answer).toContainText('RTX 4060');
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('generador FPS mejorado: buscador, filtros, gráfica dual interactiva y adaptar montaje',async ({page})=>{
  await page.addInitScript(saved=>{if(!localStorage.getItem('piezaclave-real-v1'))localStorage.setItem('piezaclave-real-v1',JSON.stringify(saved))},{...fixedBuilds.am5,gpu:'asus-5070-dual-oc',psu:'corsair-rm750e-2025'});
  await page.goto(url+'/#real-builder');
  const panel=page.locator('#gaming');
  await openGaming(page);
  await expect(page.locator('#game-bars .game-bar-row').first()).toBeVisible();
  await expect(page.locator('#game-bars .game-target-line').first()).toBeVisible();

  await page.fill('#game-search','cyberpunk');
  await expect(page.locator('#game-filter-count')).toContainText('7 de 160');
  await page.locator('[data-game-rt="on"]').click();
  await expect(page.locator('#game-filter-count')).toContainText('7 de 160');
  await page.fill('#game-search','star wars outlaws');
  await expect(page.locator('#game-filter-count')).toContainText('7 de 160');
  await page.locator('[data-game-rt="off"]').click();
  await expect(page.locator('#game-filter-count')).toContainText('0 de 160');
  await expect(page.locator('#game-title')).toBeDisabled();
  await page.locator('#game-filters-clear').click();
  await expect(page.locator('#game-filter-count')).toHaveText('');

  await page.locator('#game-recent').click();
  await expect(page.locator('.game-bars-legend')).toContainText('Tu GPU');
  await page.locator('#game-bars .game-bar-row[data-gpu="RTX 5070 Ti"]').click();
  await expect(page.locator('#game-gpu')).toHaveValue('RTX 5070 Ti');

  const cpuBefore=await page.locator('#real-slot-cpu .real-slot-model').textContent();
  await page.locator('#game-build-adapt').click();
  await expect(page.locator('#game-apply')).toContainText('Aplicar cambio (1 pieza)');
  await page.locator('#game-apply').click();
  await expect(page.locator('#real-slot-cpu .real-slot-model')).toHaveText(cpuBefore);
  await expect(page.locator('#real-slot-gpu .real-slot-model')).toContainText('5070 Ti');
  await page.locator('#game-undo').click();
  await expect(page.locator('#real-slot-gpu .real-slot-model')).toContainText('5070');

  await page.locator('#cpu-mode').click();
  await expect(page.locator('#game-bars .game-bar-row[data-cpu]').first()).toBeVisible();
  await expect(page.locator('#game-bars .game-badge-socket').first()).toBeVisible();
  await expect(page.locator('.cpu-scaling-summary')).toBeVisible();
  await page.locator('#cpu-chart-my-socket').click();
  await expect(page.locator('#game-bars .game-bar-row[data-cpu]')).toHaveCount(2);
  await page.locator('#cpu-chart-my-socket').click();
  const baseCpu=await page.locator('#cpu-base').inputValue();
  const selCpu=await page.locator('#cpu-selected').inputValue();
  await page.locator('#cpu-swap').click();
  await expect(page.locator('#cpu-base')).toHaveValue(selCpu);
  await expect(page.locator('#cpu-selected')).toHaveValue(baseCpu);
  await page.locator('#game-bars .game-bar-row[data-cpu="ryzen-5800x3d"]').click();
  await expect(page.locator('#game-apply')).toContainText('Aplicar cambios (3 piezas)');
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);

  // Enlace directo con estado GPU, FPS personalizados y filtros en la gráfica.
  await page.goto(url+'/?benchmarks=gpu&g=9&p=0&fps=100&b=adapt#gaming');
  await expect(page.locator('#gaming')).toHaveJSProperty('open',true);
  await expect(page.locator('#game-target')).toHaveValue('custom');
  await expect(page.locator('#game-target-custom')).toHaveValue('100');
  await expect(page.locator('#game-answer .game-vs-mine')).toContainText('RTX 5070');
  await openDetails(page.locator('#game-ranking'));
  await page.locator('[data-chart-vendor="AMD"]').click();
  await expect(page.locator('#game-bars .game-bar-row')).toHaveCount(2);
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);

  // Modo «Rendimiento de una GPU» con comparación, filtro ≥ objetivo y salto a juego.
  await page.locator('.game-open-card').click();
  await expect(page.locator('#card-mode')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#game-bars .card-game-row').first()).toBeVisible();
  await expect(page.locator('.card-res-tile').first()).toBeVisible();
  await page.locator('[data-card-res-jump="1440p"]').click();
  await expect(page.locator('[data-card-res="1440p"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('[data-card-reach="pass"]').click();
  await expect(page.locator('#game-bars .card-game-row').first()).toHaveAttribute('data-meets','true');
  await page.locator('#game-bars .card-game-row').first().click();
  await expect(page.locator('#gpu-mode')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.game-profile-tile').first()).toBeVisible();
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);

  // Enlace multi-juego (?x=), marca del cuello de botella, filtro VRAM y cambio de perfil RT.
  await page.goto(url+'/?benchmarks=gpu&g=8&p=0&x=9.0,10.0&fps=90#gaming');
  await expect(page.locator('#game-results-list .game-evidence.is-limiting')).toBeVisible();
  await openDetails(page.locator('#game-ranking'));
  await page.locator('[data-chart-vram="16"]').click();
  await expect(page.locator('#game-bars .game-bar-row').first()).toHaveAttribute('data-vram',/^(16|24|32)$/);
  await page.locator('#game-more > summary').click();
  await page.locator('#game-extra-clear').click();
  await expect(page.locator('.game-profile-tile').first()).toBeVisible();
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('familias de gráficas por marca y preferencia de vista',async ({page})=>{
  await page.goto(url);
  await openCatalog(page);
  await page.locator('#real-search').fill('RTX 5070');
  await page.locator('#real-group').check();
  const family=page.locator('.part-family').filter({has:page.getByText('NVIDIA GeForce RTX 5070',{exact:true})});
  await expect(page.locator('.part-family')).toHaveCount(2);
  await family.locator('> summary').click();
  await family.locator('.part-brand summary').filter({hasText:'ASUS'}).click();
  const card=family.locator('.real-card:visible').first();
  await expect(card).toContainText('ASUS');
  await (await inMore(card.locator('[data-compare-id]'))).click();
  await expect(card.locator('[data-compare-id]')).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await expect(page.locator('#real-group')).toBeChecked();
  await openCatalog(page);
  await page.locator('#real-group').uncheck();
  await expect(page.locator('#real-parts article').first()).toBeVisible();
});

test('Mejora mi PC compara propuestas y actualiza el consumo sin desbordar la pantalla',async ({page})=>{
  await page.goto(url);
  const click=id=>page.locator('#'+id).click();
  await click('upgrade-open');
  await openDetails(page.locator('#upgrade-manual'));
  await click('upgrade-start');
  await page.selectOption('#upgrade-goal','fps');
  const first=page.locator('#upgrade-options button').first();
  await expect(first).toBeVisible();
  const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth);
  expect(await fits()).toBe(true);
  await first.click();
  await expect(page.locator('#upgrade-result')).toContainText('Cambios: 1');
  expect(await fits()).toBe(true);
  await click('upgrade-close');
  await openEnergy(page);
  await page.fill('#energy-hours','4');
  await page.fill('#energy-rate','0,15');
  await expect(page.locator('#energy output')).toContainText('41,52 kWh en 30 días · 6,23 €');
  expect(await fits()).toBe(true);
});

test('amplía la foto bajo demanda y conserva la vista previa si falla el original',async ({page})=>{
  const part=realProducts.find(p=>p.reference==='DUAL-RTX5070-O12G');
  let originals=0;
  await page.route('https://images.icecat.biz/**',route=>{
    if(route.request().url()===part.image.src){
      originals++;
      if(originals===1)return route.abort();
    }
    return route.fulfill({path:'public/piezas.webp',contentType:'image/webp'});
  });
  await page.goto(url+'/#catalogo-real');
  await page.locator('#real-search').fill(part.reference);
  const area=page.locator('#real-parts .real-card-photo-area').first();
  // La ficha se repinta al llegar los datos: si cambia a mitad del desplazamiento, se repite.
  await expect(()=>area.scrollIntoViewIfNeeded()).toPass();
  const zoom=area.getByRole('button',{name:/^(Ampliar foto|Ver \d+ fotos) de /});
  await expect(zoom).toBeVisible();
  expect(originals).toBe(0);
  await zoom.click();
  const dialog=page.locator('.real-photo-dialog');
  await expect.poll(()=>originals).toBe(1);
  await expect(dialog.locator('.real-photo-frame img')).toHaveJSProperty('complete',true);
  expect(await dialog.locator('.real-photo-frame img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(zoom).toBeFocused();
  await zoom.press('Enter');
  // Mientras llega el original, la vista previa sigue en el marco.
  await expect(dialog.locator('.real-photo-frame img[src="'+part.image.src+'"]')).toHaveCount(1);
  const zoomToggle=dialog.getByRole('button',{name:'Ampliar 2×'});
  await zoomToggle.click();
  await expect(dialog.getByRole('button',{name:'Ajustar'})).toHaveAttribute('aria-pressed','true');
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await dialog.getByRole('button',{name:'Cerrar'}).click();
  await expect(dialog).toHaveCount(0);
});

test('compatibilidad avanzada en montajes compartidos y al recargar',async ({page})=>{
  const build={...fixedBuilds.am4,board:'msi-b450-tomahawk-max',case:'nzxt-h5-flow-2024-black'};
  await page.goto(catalogBuildUrl(build,url));
  await page.locator('#shared-pc').getByRole('button',{name:'Usar este PC'}).click();
  const checks=page.locator('#real-checks');
  await expect(checks).toContainText('SATA5 y SATA6');
  await expect(checks).toContainText('no tiene conector interno USB-C frontal');
  await page.goto(url);
  await expect(checks).toContainText('SATA5 y SATA6');
  await expect(checks).toContainText('no tiene conector interno USB-C frontal');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('pulsar una pieza del grid abre el buscador de cabecera con chip eliminable y teclado',async ({page})=>{
  await page.goto(url);
  const input=page.locator('#real-quick-search-input');
  const chip=page.locator('#real-quick-filter-chip');
  const clear=page.locator('#real-quick-filter-clear');
  const results=page.locator('#real-quick-search-results');
  const gpuSlot=page.locator('#real-slot-gpu');
  await expect(chip).toBeHidden();
  await gpuSlot.click();
  await expect(chip).toBeVisible();
  await expect(page.locator('#real-quick-filter-label')).toHaveText('Tarjeta gráfica');
  await expect(gpuSlot).toHaveAttribute('aria-current','true');
  await expect(input).toBeFocused();
  await expect(results.locator('.real-quick-item').first()).toBeVisible();
  await expect(results.locator('.real-quick-item .real-price-state').first()).toBeVisible();
  await expect(results.locator('.real-quick-cat')).toHaveCount(0);
  await expect(results.locator('.real-quick-facts').first()).toHaveText(/GB de memoria/);
  await input.press('ArrowDown');
  await expect(results.locator(':is(button:not(:disabled),a[href])').first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(input).toBeFocused();
  await input.fill('5060');
  await expect(results.locator('.real-quick-item').first()).toContainText('5060');
  await clear.click();
  await expect(chip).toBeHidden();
  await expect(gpuSlot).not.toHaveAttribute('aria-current','true');
  await expect(input).toBeFocused();
  await page.locator('#real-slot-ram').click();
  await expect(page.locator('#real-quick-filter-label')).toHaveText('Memoria RAM');
  await input.press('Backspace');
  await expect(chip).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('el selector deja a mano el catálogo y permite volver a la pieza sin cambiarla',async ({page,hasTouch})=>{
  await page.goto(url);
  const slot=page.locator('#real-slot-gpu'),input=page.locator('#real-quick-search-input');
  const current=await slot.locator('.real-slot-model').innerText();
  if(hasTouch)await slot.tap();
  else await slot.press('Enter');
  const results=page.locator('#real-quick-search-results'),footer=results.locator('.real-quick-footer');
  const back=footer.getByRole('button',{name:'Volver a mi PC'}),all=footer.getByRole('button',{name:/Ver catálogo/});
  await expect(all).toBeInViewport({ratio:1});
  await expect(input).toBeInViewport({ratio:1});
  const last=results.locator('.real-quick-item').last();
  await last.scrollIntoViewIfNeeded();
  await expect(back).toBeInViewport({ratio:1});
  const box=await last.boundingBox();
  expect(box.y+box.height).toBeLessThanOrEqual((await boxOf(footer)).y);
  await input.fill('5060');
  await expect(results.locator('.real-quick-item').first()).toBeInViewport({ratio:1});
  await back.click();
  await expect(results).toBeHidden();
  await expect(input).toHaveValue('');
  await expect(page.locator('#real-quick-filter-chip')).toBeHidden();
  await expect(slot).toBeFocused();
  await expect(slot.locator('.real-slot-model')).toHaveText(current);
  await slot.press('Enter');
  await all.press('Tab');
  await expect(results).toBeHidden();
  await expect(input).not.toHaveAttribute('aria-expanded');
});

test('la lista de compra abre en ventana, lleva a las alternativas y devuelve el foco',async ({page})=>{
  await page.goto(url);
  const open=page.locator('#shopping-open');
  await open.click();
  const list=page.locator('#shopping-list');
  await expect(page.locator('#dc-modal-title')).toHaveText('Lista de compra');
  await expect(list.locator('.shopping-item')).toHaveCount(8);
  await expect(list.locator('.shopping-total')).toBeVisible();
  expect(await list.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(open).toBeFocused();
  await page.locator('#start-empty').click();
  await page.keyboard.press('Escape');
  await open.click();
  await expect(list.locator('.shopping-summary .shopping-pending')).toHaveText('No incluye: 8 piezas por elegir.');
  await list.getByRole('button',{name:'Elegir Placa base',exact:true}).click();
  await expect(list).toBeHidden();
  await expect(page.locator('#real-quick-filter-label')).toHaveText('Placa base');
  await expect(page.locator('#real-quick-search-results .real-quick-item').first()).toBeVisible();
  await page.getByRole('button',{name:'Volver a la lista',exact:true}).click();
  await expect(list).toBeVisible();
  await expect(list.locator('.shopping-pending')).toContainText('8 piezas por elegir');
  await expect(list.getByRole('button',{name:'Elegir Placa base',exact:true})).toBeFocused();
});

test('al volver a la lista se conserva el foco en la segunda unidad de almacenamiento',async ({page})=>{
  await servePrices(page,[]);
  await page.addInitScript(saved=>localStorage.setItem('piezaclave-real-v1',JSON.stringify(saved)),{...fixedBuilds.am5,ssd2:'samsung-990-pro-2tb'});
  await page.goto(url);
  const disk=page.locator('#real-ssd2-change');
  await expect(disk).toBeVisible();
  await page.locator('#shopping-open').click();
  const alternatives=page.locator('#shopping-list [data-slot="ssd2"]').getByRole('button',{name:/Ver alternativas para/});
  await alternatives.press('Enter');
  await page.getByRole('button',{name:'Volver a la lista',exact:true}).press('Enter');
  await expect(alternatives).toBeFocused();
  await expect(alternatives).toBeInViewport({ratio:1});
  await closeModal(page);
  await expect(disk).toBeFocused();
});

test('guardar propone un nombre con el precio, lo respeta si se cambia y no lo repite',async ({page})=>{
  await servePrices(page,testOffers(Object.values(fixedBuilds.am5)));
  await page.route('https://**',route=>route.abort());
  await page.goto(url);
  await page.locator('#cover-tool-saved').click();
  const name=page.locator('#real-saved-name'),save=page.locator('#real-saved-form button'),rows=page.locator('#real-saved-list>li');
  await expect(name).toHaveValue('PC de 830 € con RTX 5070');
  await save.click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('PC de 830 € con RTX 5070');
  // Ya guardado: no propone otra copia igual.
  await expect(name).toHaveValue('');
  await name.fill('El del salón');
  await save.click();
  await expect(rows).toHaveCount(2);
  await rows.first().getByRole('button',{name:'Renombrar montaje: El del salón',exact:true}).click();
  await page.locator('#real-rename-name').fill('El del despacho');
  await page.locator('#real-rename-name').press('Enter');
  await expect(rows.first()).toContainText('El del despacho');
});

test('la lista de compra recuerda lo que ya se tiene sin cambiar el total',async ({page})=>{
  await servePrices(page,testOffers(Object.values(fixedBuilds.am5)));
  await page.route('https://**',route=>route.abort());
  await page.goto(url);
  await page.locator('#shopping-open').click();
  const list=page.locator('#shopping-list'),apart=list.locator('.shopping-apart'),total=list.locator('.shopping-total');
  await expect(apart).toHaveText('Aparte: Windows, pantalla, teclado y ratón.');
  const before=await total.textContent();
  await list.getByRole('checkbox',{name:'Pantalla'}).check();
  await expect(list.getByRole('checkbox',{name:'Pantalla'})).toBeFocused();
  await expect(apart).toHaveText('Aparte: Windows, teclado y ratón.');
  await expect(total).toHaveText(before);
  expect(await list.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.reload();
  await page.locator('#shopping-open').click();
  await expect(list.getByRole('checkbox',{name:'Pantalla'})).toBeChecked();
  for(const extra of ['Windows','Teclado','Ratón'])await list.getByRole('checkbox',{name:extra}).check();
  await expect(apart).toHaveCount(0);
});

// Ofertas de prueba para las piezas indicadas.
const testOffers=(ids,now=Date.now())=>ids.map((id,index)=>{
  const {reference,brand}=realProducts.find(part=>part.id===id);
  return {productId:id,reference,brand,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',condition:'new',
    merchantId:'test-one',merchant:'Tienda A',seller:'Tienda A',url:'https://test-one.example/'+id,
    priceCents:10000+index*100,shippingCents:0,observedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+3600000).toISOString()};
});
const servePrices=(page,rows)=>page.route(/\/price-data\.js(?:\?[^#]*)?$/,route=>route.fulfill({contentType:'text/javascript',
  body:'export const publishedPrices='+JSON.stringify(rows)+';'}));

test('la lista de compra propone alternativas con oferta, las aplica a la vez y permite deshacer',async ({page})=>{
  const am5=fixedBuilds.am5;
  // Sin oferta quedan la placa y la RAM; las dos tienen una alternativa parecida.
  await servePrices(page,testOffers([am5.cpu,am5.gpu,am5.ssd,am5.psu,am5.case,am5.cooler,'asus-tuf-b850m-plus-wifi','corsair-vengeance-32-6000-cl36']));
  await page.goto(url);
  const slots=page.locator('#real-build-slots .real-slot-model'), original=await slots.allTextContents();
  await expect(page.locator('#real-build-price')).toContainText('2 piezas sin precio');
  await page.locator('#shopping-open').click();
  const list=page.locator('#shopping-list');
  await list.getByRole('button',{name:'Buscar alternativas con oferta'}).click();
  const changes=list.locator('.shopping-fix').getByRole('checkbox');
  await expect(changes).toHaveCount(2);
  await expect(changes.first()).toBeFocused();
  await expect(list.locator('.shopping-after')).toContainText('828,00');
  expect(await slots.allTextContents()).toEqual(original);
  await changes.first().uncheck();
  await expect(changes.first()).toBeFocused();
  await expect(list.getByRole('button',{name:'Aplicar 1 cambio',exact:true})).toBeVisible();
  await changes.first().check();
  expect(await list.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await list.getByRole('button',{name:'Aplicar 2 cambios'}).click();
  await expect(list.locator('.shopping-summary')).toHaveAttribute('data-state','complete');
  await expect(slots.nth(2)).toContainText('B850M-PLUS WIFI');
  const undo=list.getByRole('button',{name:'Deshacer',exact:true});
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(list.locator('.shopping-summary')).toHaveAttribute('data-state','partial');
  expect(await slots.allTextContents()).toEqual(original);
});

test('en el móvil una barra repite el total y se retira cuando ya se ve o se escribe',async ({page,isMobile})=>{
  await servePrices(page,testOffers(Object.values(fixedBuilds.am5)));
  await page.goto(url);
  const bar=page.locator('.total-bar');
  if(!isMobile){
    await expect(page.locator('#real-build-price')).toContainText('Montaje completo');
    await expect(bar).toBeHidden();
    return;
  }
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Total: 828,00');
  await expect(bar).toContainText('Ejemplo · Montaje completo');
  await page.locator('#real-build-price').scrollIntoViewIfNeeded();
  await expect(bar).toBeHidden();
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await expect(bar).toBeVisible();
  await page.locator('#real-quick-search-input').tap();
  await expect(bar).toBeHidden();
  await page.keyboard.press('Escape');
  await page.locator('#real-quick-search-input').blur();
  await expect(bar).toBeVisible();
  const open=bar.getByRole('button',{name:'Lista de compra'});
  await open.tap();
  await expect(page.locator('#shopping-list')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await page.addStyleTag({content:'html {font-size:200% !important}'});
  await expect(bar).toBeVisible();
  const copy=bar.locator('p');
  expect(apart(await copy.boundingBox(),await open.boundingBox())).toBe(true);
  expect(await copy.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('al tocar una pieza en pantalla táctil el buscador no toma el foco ni abre el teclado',async ({page,hasTouch})=>{
  test.skip(!hasTouch,'Solo en pantallas táctiles.');
  await page.goto(url);
  await page.locator('#real-slot-gpu').tap();
  const results=page.locator('#real-quick-search-results');
  await expect(results.locator('.real-quick-item').first()).toBeVisible();
  await expect(page.locator('#real-quick-search-input')).not.toBeFocused();
  await expect(results.getByRole('button',{name:'Con precio primero'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(results).toBeHidden();
  await page.locator('#real-quick-search-input').tap();
  await expect(results).toBeVisible();
  await expect(page.locator('#real-quick-search-input')).toBeFocused();
  // Algunos navegadores envían el clic de ratón tras el toque.
  const slot=page.locator('#real-slot-cpu');
  await slot.dispatchEvent('pointerdown',{pointerType:'touch'});
  await slot.dispatchEvent('click',{detail:1,pointerType:'mouse'});
  await expect(results.getByRole('button',{name:'Con precio primero'})).toBeFocused();
});

test('al cambiar una pieza salen antes las de precio parecido y, en gráficas, modelos distintos',async ({page})=>{
  const priced=(id,priceCents)=>({...testOffers([id])[0],priceCents});
  const current=exampleBuilds.find(({name})=>name==='Jugar en 1440p').build;
  const board=realProducts.filter(part=>part.type==='board'&&part.spec?.socket==='AM5'&&part.spec.memory==='DDR5'&&part.id!==current.board&&!part.browseOnly).slice(0,3);
  const gpus=model=>realProducts.filter(part=>part.type==='gpu'&&!part.browseOnly&&part.spec?.psuMin<=650&&part.spec.connector==='8-pin'&&new RegExp(model+'(?! Ti)').test(part.model)).slice(0,2);
  const [near,next]=gpus('RTX 5060'), [cheap]=gpus('RX 7600(?! XT)');
  await servePrices(page,[
    priced(current.board,16000),priced(board[0].id,60000),priced(board[1].id,15000),priced(board[2].id,6000),
    priced(current.gpu,100000),priced(near.id,98000),priced(next.id,99000),priced(cheap.id,50000)
  ]);
  await page.goto(url);
  const names=page.locator('#real-quick-search-results .real-quick-name'), sort=page.locator('.real-quick-sort');
  await page.locator('#real-slot-board').click();
  await expect(sort.getByRole('button',{name:'Parecidas primero'})).toHaveAttribute('aria-pressed','true');
  await expect(names.nth(1)).toContainText(board[1].model);
  await expect(names.nth(2)).toContainText(board[2].model);
  await expect(names.nth(3)).toContainText(board[0].model);
  await sort.getByRole('button',{name:'Más baratas'}).click();
  await expect(names.nth(1)).toContainText(board[2].model);
  await sort.getByRole('button',{name:'Parecidas primero'}).click();
  await page.keyboard.press('Escape');
  await page.locator('#real-slot-gpu').click();
  // La segunda RTX 5060 cuesta casi lo mismo, pero antes va otro modelo.
  await expect(names.nth(1)).toContainText(near.model);
  await expect(names.nth(2)).toContainText(cheap.model);
  await expect(names.nth(3)).toContainText(next.model);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('la cabecera de las páginas estáticas no gasta filas de más',async ({page,isMobile})=>{
  await page.goto(url+'/guias/');
  const header=page.locator('header.static-masthead');
  await expect(header.getByRole('link',{name:'Cuello de botella'})).toBeVisible();
  // Una fila en escritorio y dos en móvil.
  expect((await header.boundingBox()).height).toBeLessThan(isMobile?130:90);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('los ejemplos publicados se cuentan por uso, enseñan su precio y se aplican enteros',async ({page})=>{
  await page.unroute(examplesFile);
  await servePrices(page,testOffers([...new Set(exampleBuilds.flatMap(({build})=>Object.values(build)))]));
  await page.goto(url);
  await openPresets(page);
  const cards=page.locator('.real-preset-card');
  await expect(cards).toHaveCount(exampleBuilds.length);
  for(const {name} of exampleBuilds){
    const card=page.getByRole('button',{name,exact:true});
    await expect(card.locator('.real-preset-price')).toHaveText(/€$/);
    expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  await page.getByRole('button',{name:'Un PC pequeño',exact:true}).click();
  await expect(page.locator('#real-preset-status')).toHaveText('Ejemplo cargado: Un PC pequeño.');
  await closeModal(page);
  await expect(page.locator('#real-builder-identity')).toHaveText('Ejemplo: Un PC pequeño');
  await expect(page.locator('#real-build-price')).toContainText('Montaje completo');
  await expect(page.locator('#kpi-clearance-value')).toHaveText('Todo cabe');
});

test('un presupuesto libre propone un PC que cabe en él y solo se aplica al pedirlo',async ({page})=>{
  const {empezar,pequeno}=Object.fromEntries(exampleBuilds.map(({key,build})=>[key,build]));
  // Las piezas de dos ejemplos y una caja y un disco que cumplen las reglas de la propuesta.
  await servePrices(page,testOffers([...new Set([...Object.values(empezar),...Object.values(pequeno)])]));
  await page.goto(url);
  const slots=page.locator('#real-build-slots .real-slot-model'), original=await slots.allTextContents();
  const amount=page.getByLabel('Otro presupuesto, en euros');
  await amount.fill('1.200 €');
  await amount.press('Enter');
  const panel=page.locator('#budget-start');
  await expect(panel.locator('.budget-start-parts li')).toHaveCount(8);
  await expect(panel.locator('.budget-start-head')).toContainText('Te sobran');
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(await slots.allTextContents()).toEqual(original);
  await panel.getByLabel('¿Cuánto quieres gastar?').fill('100');
  await panel.getByRole('button',{name:'Buscar PC'}).click();
  await expect(panel.locator('.budget-start-head')).toContainText('no llega');
  await panel.getByLabel('¿Cuánto quieres gastar?').fill('mucho');
  await panel.getByRole('button',{name:'Buscar PC'}).click();
  await expect(panel.locator('#budget-start-result')).toHaveText('Escribe un importe en euros, por ejemplo 1.200.');
  await panel.getByLabel('¿Cuánto quieres gastar?').fill('1200');
  await panel.getByRole('button',{name:'Buscar PC'}).click();
  await panel.getByRole('button',{name:'Usar este PC'}).click();
  await expect(panel).toBeHidden();
  await expect(page.locator('#real-build-price')).toContainText('Montaje completo');
  expect(await slots.allTextContents()).not.toEqual(original);
  await page.getByRole('button',{name:'Recuperar montaje anterior'}).first().click();
  expect(await slots.allTextContents()).toEqual(original);
});

test('la lista de compra junta las piezas por tienda, cuenta un envío y ofrece menos tiendas',async ({page,isMobile})=>{
  const ids=Object.values(fixedBuilds.am5), a=testOffers(ids).map(row=>({...row,shippingCents:500}));
  // Tienda B solo mejora la primera pieza, y por poco.
  const b={...a[0],merchantId:'test-two',merchant:'Tienda B',seller:'Tienda B',priceCents:9000,shippingCents:0};
  await servePrices(page,[...a,b]);
  await page.goto(url);
  await expect(page.locator('#real-build-price')).toContainText('823,00');
  // Cada tarjeta dice lo que cuesta la pieza; el envío solo se suma en el total.
  await expect(page.locator('#real-build-price')).toContainText(/Envío 5,00\s€/);
  const cents=(await page.locator('#real-build-slots .real-slot-price').allTextContents()).map(text=>Number(text.match(/([\d.]+,\d{2})\s€/)?.[1].replace('.','').replace(',','')||0));
  expect(cents.reduce((sum,value)=>sum+value,500)).toBe(82300);
  await page.locator('#shopping-open').click();
  const list=page.locator('#shopping-list'), groups=list.locator('.shopping-group');
  await expect(groups).toHaveCount(2);
  await expect(groups.first()).toContainText('Tienda A');
  await expect(groups.first()).toContainText(/7 piezas · 733,00\s€ · envío 5,00\s€/);
  await expect(list.locator('.shopping-total')).toContainText('823,00');
  const fewer=list.getByRole('button',{name:/En menos tiendas/});
  await fewer.click();
  await expect(fewer).toBeFocused();
  await expect(fewer).toHaveAttribute('aria-pressed','true');
  await expect(groups).toHaveCount(1);
  await expect(list.locator('.shopping-total')).toContainText('833,00');
  expect(await list.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  if(isMobile)for(const row of await list.locator('.shopping-item').all())
    expect((await boxOf(row)).height).toBeLessThan(110);
});

test('las tres tarjetas de la portada miden lo mismo y no dejan huecos',async ({page,isMobile})=>{
  await page.goto(url);
  const cards=page.locator('#builder-cover .start-way');
  await expect(cards).toHaveCount(3);
  for(const width of isMobile?[null]:[1440,1100,900,768]){
    if(width)await page.setViewportSize({width,height:900});
    // Hueco entre el último bloque de cada tarjeta y el que tiene encima.
    const gaps=await cards.evaluateAll(els=>els.map(el=>{
      const [above,last]=[...el.children].filter(child=>child.offsetHeight).slice(-2).map(child=>child.getBoundingClientRect());
      return last.top-above.bottom;
    }));
    for(const gap of gaps)expect(gap,`hueco a ${width??'móvil'} px: ${gaps}`).toBeLessThan(24);
    await expect(page.locator('.start-amount input')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('en una tableta táctil los importes de la portada se pulsan bien y no agrandan la tarjeta',async ({browser,isMobile})=>{
  test.skip(isMobile,'Basta con probarlo una vez.');
  for(const width of [820,1024]){
    const context=await browser.newContext({viewport:{width,height:1100},hasTouch:true,isMobile:true}), page=await context.newPage();
    await page.route('https://**',route=>route.abort());
    await page.goto(url);
    const cards=page.locator('#builder-cover .start-way');
    for(const link of await cards.locator('.start-budgets a').all())expect((await boxOf(link)).height).toBeGreaterThanOrEqual(44);
    const gaps=await cards.evaluateAll(els=>els.map(el=>{
      const [above,last]=[...el.children].filter(child=>child.offsetHeight).slice(-2).map(child=>child.getBoundingClientRect());
      return last.top-above.bottom;
    }));
    for(const gap of gaps)expect(gap,`hueco a ${width} px: ${gaps}`).toBeLessThan(24);
    await context.close();
  }
});

test('por juego y FPS basta con tres preguntas y el resto queda en «Más opciones»',async ({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto(url);
  await page.locator('#cover-tool-fps').click();
  const quick=page.locator('#game-quick'), answer=page.locator('#game-answer');
  await expect(answer).toContainText('145,7');
  await expect(page.locator('#game-advanced')).not.toHaveAttribute('open','');
  await expect(quick.locator('select')).toHaveCount(1);
  const titles=await quick.locator('option').allTextContents();
  expect(new Set(titles).size).toBe(titles.length);
  await quick.getByLabel('Juego').selectOption('Battlefield 6');
  await quick.getByRole('button',{name:'1440p'}).click();
  await expect(quick.getByRole('button',{name:'1440p'})).toHaveAttribute('aria-pressed','true');
  await quick.getByRole('button',{name:'60',exact:true}).click();
  await expect(answer.locator('h3')).toContainText('1440p');
  await expect(answer).toContainText('Objetivo de 60 FPS alcanzado');
  // Un juego sin pruebas en esa resolución pasa a una que sí tiene.
  await quick.getByRole('button',{name:'1080p'}).click();
  await quick.getByLabel('Juego').selectOption('Valorant');
  await expect(quick.getByRole('button',{name:'1080p'})).toBeDisabled();
  await expect(answer.locator('h3')).toContainText('1440p');
  for(const button of await quick.getByRole('button').all())expect((await boxOf(button)).height).toBeGreaterThanOrEqual(44);
  expect(await page.locator('#gaming').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('qué puedes jugar sigue a la gráfica elegida, se esconde sin pruebas y abre todos sus juegos',async ({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto(url);
  const play=page.locator('#real-play');
  await expect(play).toContainText('Tu RTX 5070 a 1440p');
  await expect(play.locator('li')).toHaveCount(3);
  await expect(play.locator('li strong').first()).toHaveText(/^\d+ FPS$/);
  await play.getByRole('button',{name:'Ver más juegos con RTX 5070'}).click();
  const games=page.locator('#my-games');
  await expect(games.locator('[data-games-res="1440p"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#my-games-status')).toContainText('RTX 5070 a 1440p');
  expect(await games.locator('li').count()).toBeGreaterThan(20);
  await expect(games).not.toContainText('€');
  await games.getByRole('searchbox').fill('cyberpunk 2077');
  await expect(games.locator('li').first()).toContainText('FPS');
  await games.getByRole('searchbox').fill('zzz');
  await expect(page.locator('#my-games-status')).toContainText('No hay ninguna prueba');
  await games.getByRole('searchbox').fill('');
  expect(await games.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await games.getByRole('button',{name:'Buscar un PC para otro juego'}).click();
  await expect(page.locator('#game-quick')).toBeVisible();
  await expect(page.locator('#game-answer')).toContainText('FPS medios');
  await closeModal(page);
  await usePreset(page,page.locator('[data-real-preset="am4"]'),'click');
  await expect(play).not.toContainText('RTX 5070');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('mi presupuesto usa las ofertas sin escribir precios y admite los propios',async ({page})=>{
  await servePrices(page,testOffers(Object.values(fixedBuilds.am5)));
  await page.goto(url);
  const kpi=page.locator('#kpi-budget-value'), total=page.locator('#personal-total');
  await expect(page.locator('#real-build-price')).toContainText('Montaje completo');
  await expect(kpi).toHaveText('Pon tu presupuesto');
  const price=Number((await page.locator('#real-build-price strong').textContent()).replace(/[^\d,]/g,'').replace(',','.'));
  await page.locator('#kpi-budget-btn').click();
  await page.fill('#personal-limit',String(Math.ceil(price)+50));
  await expect(total).toHaveText(/^Te quedan 5\d,\d\d/);
  await expect(page.locator('#personal-cpu')).toBeHidden();
  await openDetails(page.locator('#personal-own'));
  await expect(page.locator('#personal-cpu')).toHaveAttribute('placeholder',/^\d+,\d\d$/);
  await page.fill('#personal-cpu','9000');
  await expect(total).toHaveText(/^Te pasas/);
  expect(await page.locator('#personal-budget').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  // En móvil el campo y el nombre de la pieza conservan sitio para leerse.
  expect((await boxOf(page.locator('#personal-rows strong').first())).height).toBeLessThan(40);
  expect((await boxOf(total)).height).toBeLessThan(70);
  await closeModal(page);
  await expect(kpi).toHaveText(/^Te pasas/);
});

test('el catálogo enseña cinco filtros como mucho y despliega los técnicos cuando hay uno activo',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  await openDetails(page.locator('#real-advanced'));
  const technical=page.locator('#real-technical');
  for(const type of ['cpu','gpu','board','ram','ssd','psu','case','cooler']){
    await page.locator('#real-category').selectOption(type);
    await expect(technical).not.toHaveAttribute('open','');
    const visible=await page.locator('.real-advanced-fields').evaluate(el=>[...el.children].filter(child=>child.matches('label,.real-filter-choices')&&child.offsetHeight).length);
    expect(visible,type).toBeGreaterThanOrEqual(4);
    expect(visible,type).toBeLessThanOrEqual(5);
  }
  await page.locator('#real-category').selectOption('gpu');
  await openDetails(technical);
  await page.locator('#real-gpu-length').fill('250');
  await technical.locator('summary').click();
  await page.locator('#real-order').selectOption('name');
  await expect(technical).toHaveAttribute('open','');
});

// Precios inventados para que todo el catálogo esté a la venta en una sola tienda.
async function routePrices(page){
  const now=Date.now(), iso=offset=>new Date(now+offset).toISOString();
  const base={cpu:15000,board:9000,ram:15000,ssd:10000,psu:7000,case:5000,cooler:3000};
  const chips=[['RTX 5060 Ti',45000],['RTX 5060',32000],['RTX 5070 Ti',95000],['RTX 5070',70000],['RX 9070 XT',80000],['RTX 5080',130000]];
  const rows=realProducts.filter(part=>!part.browseOnly).flatMap(part=>{
    const price=part.type==='gpu'?chips.find(([chip])=>part.model.includes(chip))?.[1]:base[part.type];
    return price?[{productId:part.id,reference:part.reference,brand:part.brand,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,
      stock:'in-stock',condition:'new',merchantId:'test-one',merchant:'Comercio de prueba A',seller:'Vendedor de prueba',
      url:'https://test-one.example/'+part.id,priceCents:price,shippingCents:500,observedAt:iso(-60000),expiresAt:iso(3600000)}]:[];
  });
  await page.route(/\/price-data\.js(?:\?[^#]*)?$/,r=>r.fulfill({contentType:'text/javascript',body:'export const publishedPrices='+JSON.stringify(rows)+';'}));
}
const fitsWidth=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);

test('por juego y FPS propone un PC con precio en todas las piezas y el total a la vista',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await openModalWith(page,page.locator('#gaming'),page.locator('#cover-tool-fps'));
  await expect(page.locator('#game-verified-price strong')).toHaveText(/\d+,\d\d\s€/);
  await expect(page.locator('#game-parts .game-part-price')).toHaveCount(8);
  expect(await fitsWidth(page)).toBe(true);
  await page.locator('#game-apply').click();
  await expect(page.locator('#real-build-price')).toContainText('Montaje completo');
});

test('cada alternativa dice cuánto cambia el total del PC',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await expect(page.locator('#real-build-price')).toContainText('Montaje completo');
  await page.locator('#real-slot-gpu').click();
  await page.locator('#real-quick-search input').fill('RTX 5080');
  const delta=page.locator('#real-quick-search-results .price-delta').first();
  await expect(delta).toContainText('+600');
  await expect(delta).toHaveAttribute('data-dir','more');
  await page.locator('#real-quick-search input').fill('RTX 5060 Ti');
  await expect(delta).toContainText('−250');
  expect(await fitsWidth(page)).toBe(true);
});

test('compartir abre el menú del móvil con un toque; sin él, ofrece WhatsApp y copiar',async ({page,isMobile})=>{
  await page.addInitScript(()=>{
    window.sharedBuilds=[];
    Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharedBuilds.push(data);}});
  });
  await page.goto(url);
  await expect(page.locator('#real-share-whatsapp')).toHaveAttribute('href',/^https:\/\/wa\.me\/\?text=/);
  const jump=page.locator('#real-output-jump');
  if(isMobile)await jump.tap();
  else{
    await jump.click();
    await expect(page.locator('#dc-modal-title')).toHaveText('Compartir');
    await page.locator('#real-share').click();
  }
  await expect.poll(()=>page.evaluate(()=>window.sharedBuilds.length)).toBe(1);
  const [data]=await page.evaluate(()=>window.sharedBuilds);
  expect(data.url).toContain('montaje-real=');
  expect(data.text).toContain('RTX 5070');
  if(isMobile)await expect(modalBackdrop(page)).toBeHidden();
});

test('mejorar mi PC propone un cambio dentro del importe, lo pone y lo deshace',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  const models=page.locator('#real-build-slots .real-slot-model');
  // Con un montaje propio; un ejemplo no cuenta como el PC de quien entra.
  await page.locator('#real-slot-cpu').click();
  await page.locator('#real-quick-search input').fill('Ryzen 7 7700X');
  await page.locator('#real-quick-search-results').getByRole('button',{name:/^Elegir/}).first().click();
  await expect(page.locator('#real-builder-identity')).toHaveText('Mi montaje');
  const before=await models.allTextContents();
  await page.locator('#upgrade-open').click();
  const idea=page.locator('.upgrade-idea').first();
  await expect(idea).toBeVisible();
  await page.locator('[data-upgrade-goal="gpu"]').click();
  await page.locator('[data-upgrade-limit="1000"]').click();
  await expect(idea.locator('.upgrade-idea-gain')).toHaveText(/^\+\d+\s% de FPS$/);
  await expect(idea.locator('.upgrade-idea-price')).toHaveText(/^\d{3},\d\d\s€$/);
  await page.locator('[data-upgrade-goal="ram"]').click();
  await expect(idea.locator('.upgrade-idea-gain')).toHaveText(/^De \d+ a \d+ GB$/);
  expect(await fitsWidth(page)).toBe(true);
  await idea.getByRole('button',{name:/^Poner /}).click();
  await expect.poll(()=>models.allTextContents()).not.toEqual(before);
  await page.locator('#upgrade-undo').click();
  await expect.poll(()=>models.allTextContents()).toEqual(before);
});

test('mejorar mi PC propone procesador y avisa de que el porcentaje es un máximo',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await page.locator('#upgrade-open').click();
  await page.locator('#upgrade-own-gpu').fill('RTX 5070');
  await page.locator('#upgrade-own-cpu').fill('Ryzen 5 7600');
  await page.locator('[data-upgrade-goal="cpu"]').click();
  await page.locator('[data-upgrade-limit=""]').click();
  const idea=page.locator('.upgrade-idea').first();
  await expect(idea.locator('.upgrade-idea-gain')).toHaveText(/^Hasta \+\d+\s% de FPS$/);
  await expect(idea).toContainText('Con una más sencilla se nota menos.');
  expect(await fitsWidth(page)).toBe(true);
  const model=page.locator('#real-slot-cpu .real-slot-model'), before=await model.textContent();
  await idea.getByRole('button',{name:/^Poner /}).click();
  await expect(model).not.toHaveText(before);
});

test('comparar dos piezas dice cuál cuesta más y cuánto rinde, y caben juntas',async ({page})=>{
  await routePrices(page);
  await page.goto(url+'?comparar-piezas=1.asus-5060-dual-oc.asus-5070-dual-oc#real-comparison');
  const panel=page.locator('#real-comparison');
  await expect(panel.locator('#real-compare-verdict p')).toHaveText(/rinde un \d+\s% (más|menos) en juegos que /);
  await expect(panel.locator('.real-compare-fps')).toHaveCount(2);
  await expect(panel.getByRole('row',{name:/^Precio hoy/})).toBeVisible();
  if(page.viewportSize().width>=375)
    expect(await panel.locator('.real-compare-scroll').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(2);
  expect(await fitsWidth(page)).toBe(true);
});

test('en el móvil el buscador, el tipo y los filtros caben en una barra fina',async ({page,isMobile})=>{
  test.skip(!isMobile,'Comprobación de espacio en móvil');
  await page.goto(url);
  await openCatalog(page);
  const top=selector=>page.locator(selector).evaluate(el=>el.getBoundingClientRect().top);
  const gap=async()=>await top('#real-parts article:first-child')-await top('.real-filters');
  await expect.poll(gap).toBeLessThan(270);
  await page.locator('#real-category').selectOption('gpu');
  await expect(page.locator('#real-active-filters')).toBeHidden();
  await expect.poll(gap).toBeLessThan(270);
  for(const id of ['#real-search','#real-category','#real-advanced-toggle'])
    expect((await boxOf(page.locator(id))).height).toBeGreaterThanOrEqual(44);
  expect(await page.locator('#real-search').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await expect(page.getByRole('combobox',{name:'Tipo de pieza',exact:true})).toBeVisible();
  expect(await fitsWidth(page)).toBe(true);
});

// Páginas estáticas: el buscador no carga el configurador y sus precios caducan con la oferta.
const searchPart=id=>'/tarjetas-graficas/'+id+'/';
async function routeSearch(page){
  const photo='',soon=Math.floor(Date.now()/60000)+60;
  await page.route('**/buscador.json',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({
    types:['cpu','gpu'],slugs:['procesadores','tarjetas-graficas'],thumbs:'https://images.icecat.biz/img/gallery_lows/',
    parts:[
      ['asus-5070-dual-oc',1,'ASUS Dual GeForce RTX 5070','DUAL-RTX5070-O12G','12 GB de memoria',photo,60390,1,'Tienda A',soon,0],
      ['gigabyte-5070-windforce-oc',1,'Gigabyte RTX 5070 WINDFORCE','GV-N5070WF3OC','12 GB de memoria',photo,50000,1,'Tienda B',1,0],
      ['ryzen-9700x',0,'AMD Ryzen 7 9700X','100-100001404WOF','8 núcleos',photo]
    ]})}));
}

test('el buscador de guías y fichas lleva a la ficha y no enseña precios caducados',async ({page,isMobile})=>{
  test.skip(!existsSync(new URL('../public/guias/index.html',import.meta.url)),'Páginas estáticas sin generar');
  await routeSearch(page);
  await page.goto(url+'/guias/');
  await expect(page.getByRole('link',{name:'Monta tu PC',exact:true}).first()).toBeVisible();
  const input=page.getByRole('searchbox',{name:/Buscar cualquier componente/}),results=page.locator('#site-search-results');
  await input.fill('rtx 5070');
  await expect(results.locator('.real-quick-item')).toHaveCount(2);
  await expect(results.locator('.real-quick-item').first()).toContainText('603,90 € en Tienda A (envío gratis)');
  await expect(results.locator('.real-quick-item').nth(1)).not.toContainText('€');
  await page.keyboard.press('ArrowDown');
  await expect(results.locator('.real-quick-item').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(results).toBeHidden();
  await expect(input).toBeFocused();
  await input.fill('100-100001404WOF');
  await expect(results.locator('.real-quick-item')).toHaveAttribute('href','/procesadores/ryzen-9700x/');
  await input.fill('grafica barata');
  await expect(results.locator('.search-label')).toHaveText('Tarjetas gráficas · precio de menor a mayor');
  await expect(results.locator('.real-quick-item')).toHaveCount(2);
  await input.fill('pc para fortnite');
  await expect(results.locator('.search-shortcut')).toHaveAttribute('href','/?juego=Fortnite');
  if(isMobile)expect(await input.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  expect(await fitsWidth(page)).toBe(true);
  await input.fill('rtx 5070');
  await results.locator('.real-quick-item').first().click();
  await expect(page).toHaveURL(new RegExp(searchPart('asus-5070-dual-oc')+'$'));
});

test('las ofertas de una categoría se filtran por tramo de precio',async ({page})=>{
  const {categoryPage}=await import('../scripts/generate-static.mjs');
  const html=categoryPage('case',realProducts.filter(part=>part.type==='case'),'3.49',{now:Date.parse('2026-12-18T16:00:00Z')});
  await page.route('**/cajas/',route=>route.fulfill({contentType:'text/html',body:html}));
  await page.goto(url+'/cajas/');
  const cards=page.locator('#ofertas li'),visible=cards.filter({visible:true});
  const picks=await visible.count();
  expect(picks).toBeGreaterThanOrEqual(3);
  expect(picks).toBeLessThanOrEqual(8);
  const cheap=page.locator('#ofertas [data-show="0"]');
  await cheap.click();
  await expect(cheap).toHaveAttribute('aria-pressed','true');
  for(const text of await visible.locator('.guide-price strong').allTextContents())
    expect(Number(text.replace(/[^\d,]/g,'').replace(',','.'))).toBeLessThanOrEqual(60);
  await page.locator('#ofertas [data-show="all"]').click();
  const total=await cards.count();
  while(await page.locator('#shop-more').isVisible())await page.locator('#shop-more').click();
  await expect(visible).toHaveCount(total);
  expect(await fitsWidth(page)).toBe(true);
});

test('la alternativa de cada pieza de una guía se lee a todo el ancho',async ({page})=>{
  test.skip(!existsSync(new URL('../public/guias/pc-gaming-1000-euros/index.html',import.meta.url)),'Páginas estáticas sin generar');
  await page.goto(url+'/guias/pc-gaming-1000-euros/');
  const shares=await page.locator('.guide-swap').evaluateAll(notes=>
    notes.map(note=>note.getBoundingClientRect().width/note.closest('li').getBoundingClientRect().width));
  expect(shares.length).toBeGreaterThan(0);
  expect(Math.min(...shares)).toBeGreaterThan(.95);
});

test('la guía de montaje enseña tus piezas y recuerda los pasos marcados',async ({page})=>{
  test.skip(!existsSync(new URL('../public/guias/como-montar-un-pc-paso-a-paso/index.html',import.meta.url)),'Páginas estáticas sin generar');
  await page.goto(url);
  await page.locator('#shopping-open').click();
  await page.locator('#shopping-list').getByRole('link',{name:'Cómo montarlo, paso a paso y con tus piezas',exact:true}).click();
  await expect(page.getByRole('heading',{level:1})).toHaveText('Cómo montar un PC paso a paso');
  await expect(page.locator('.assembly-part').first()).toBeVisible();
  await expect(page.locator('.assembly-part')).toHaveCount(await page.locator('[data-types]').evaluateAll(steps=>
    steps.flatMap(step=>step.dataset.types.split(' ')).filter(type=>type!=='ssd2').length));
  const total=await page.locator('[data-step]').count();
  await page.locator('[data-step]').first().check();
  await expect(page.locator('#assembly-count')).toHaveText('1 de '+total+' pasos');
  await page.reload();
  await expect(page.locator('[data-step]').first()).toBeChecked();
  await page.locator('#assembly-reset').click();
  await expect(page.locator('#assembly-count')).toHaveText('0 de '+total+' pasos');
  expect(await fitsWidth(page)).toBe(true);
});

test('las comparativas ponen las dos gráficas a la par sin salirse de la pantalla',async ({page})=>{
  test.skip(!existsSync(new URL('../public/comparativas/index.html',import.meta.url)),'Páginas estáticas sin generar');
  await page.goto(url+'/comparativas/rtx-5070-ti-vs-rx-9070-xt/');
  const sides=page.locator('.duel > li');
  await expect(sides).toHaveCount(2);
  const [a,b]=await Promise.all([sides.first().boundingBox(),sides.last().boundingBox()]);
  expect(Math.abs(a.y-b.y)).toBeLessThan(2);
  expect(a.x+a.width).toBeLessThanOrEqual(b.x);
  expect(await sides.evaluateAll(items=>items.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
  expect(await fitsWidth(page)).toBe(true);
});

test('un conflicto se arregla con un toque, avisa antes de comprar y se puede deshacer',async ({page,isMobile})=>{
  const am5=fixedBuilds.am5;
  await servePrices(page,testOffers([...new Set([...Object.values(am5),...Object.values(fixedBuilds.am4),'ryzen-5800x','kingston-fury-32-3200'])]));
  await page.goto(url);
  const slots=page.locator('#real-build-slots .real-slot-model'),fix=page.locator('#build-fix'),price=page.locator('#real-build-price');
  await expect(price).toContainText('Montaje completo');
  await expect(fix).toBeHidden();
  const original=await slots.allTextContents();
  await page.locator('#real-slot-cpu').click();
  await page.locator('#real-quick-search-input').fill('Ryzen 7 5800X');
  await page.getByRole('button',{name:'Elegir AMD Ryzen 7 5800X en Procesador',exact:true}).click();
  await expect(fix).toBeVisible();
  await expect(fix).toBeFocused();
  await expect(fix).toContainText('sockets distintos');
  await expect(price).toContainText('1 pieza no encaja');
  if(isMobile)await expect(page.locator('.total-bar').getByRole('button')).toHaveText('Arreglar');
  // La primera propuesta conserva el procesador; la otra recupera el de antes.
  const options=fix.locator('.conflict-option');
  await expect(options).toHaveCount(2);
  await expect(options.first()).toContainText('Cambiar la placa y la memoria');
  await expect(options.last()).toContainText('La que tenías antes');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const broken=await slots.allTextContents();
  await page.locator('#shopping-open').click();
  const list=page.locator('#shopping-list'),notice=list.locator('.conflict-fix');
  await expect(notice).toContainText('sockets distintos');
  await expect(list.locator('.shopping-clash')).toHaveCount(2);
  await expect(list.locator('.shopping-summary')).toHaveAttribute('data-state','partial');
  expect(await list.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await notice.getByRole('button',{name:/^Arreglar: cambiar la placa/}).click();
  await expect(notice).toContainText('Arreglado.');
  await expect(list.locator('.shopping-clash')).toHaveCount(0);
  await expect(price).toContainText('Montaje completo');
  await notice.getByRole('button',{name:'Deshacer el arreglo'}).click();
  expect(await slots.allTextContents()).toEqual(broken);
  await notice.getByRole('button',{name:'Arreglar: cambiar el procesador'}).click();
  await expect(notice).toContainText('Arreglado.');
  expect(await slots.allTextContents()).toEqual(original);
});

test('montar desde cero guía pieza a pieza, deja saltar pasos y seguir después',async ({page})=>{
  await servePrices(page,testOffers([...new Set([...exampleBuilds.map(({build})=>build),...Object.values(fixedBuilds)].flatMap(build=>Object.values(build)))]));
  await page.goto(url);
  const slots=page.locator('#real-build-slots .real-slot-model'),guide=page.locator('#guided'),title=page.locator('#dc-modal-title');
  await page.locator('#start-empty').click();
  await expect(title).toHaveText('Paso 1 de 8');
  await expect(guide.locator('.guided-foot')).toContainText('0 de 8 piezas elegidas');
  await expect(guide.locator('.guided-foot')).not.toContainText('€');
  await guide.locator('.guided-option').first().click();
  await expect(title).toHaveText('Paso 2 de 8');
  await expect(guide.getByRole('heading',{name:'Elige la placa base'})).toBeFocused();
  await expect(guide.locator('.guided-foot')).toContainText('Subtotal con envío');
  await expect(slots.first()).not.toHaveText('Sin elegir');
  // «Ver todas» lleva al buscador y, al elegir, sigue por el paso siguiente.
  await guide.getByRole('button',{name:'Ver todas las opciones'}).click();
  await expect(guide).toBeHidden();
  await page.getByRole('button',{name:'Volver al paso 2'}).click();
  await expect(guide.getByRole('heading',{name:'Elige la placa base'})).toBeFocused();
  await expect(guide.getByRole('progressbar')).toHaveJSProperty('value',1);
  await guide.getByRole('button',{name:'Ver todas las opciones'}).click();
  await page.locator('#real-quick-search-results').getByRole('button',{name:/^Elegir .* en Placa base$/}).first().click();
  await expect(title).toHaveText('Paso 3 de 8');
  await guide.getByRole('button',{name:'Volver al paso anterior'}).click();
  await expect(title).toHaveText('Paso 2 de 8');
  await guide.getByRole('button',{name:'Dejar la mía'}).click();
  await guide.getByRole('button',{name:'Saltar'}).click();
  await expect(title).toHaveText('Paso 4 de 8');
  await expect(guide.locator('.guided-frames').first()).toContainText(' FPS en ');
  expect(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  // El pie fijo no puede tapar el botón al llegar con Tab.
  for(const option of await guide.locator('.guided-option,.guided-all').all()){
    await page.keyboard.press('Tab');
    await expect(option).toBeFocused();
    const box=await option.boundingBox();
    expect(box.y+box.height).toBeLessThanOrEqual((await boxOf(guide.locator('.guided-foot'))).y+1);
  }
  // Se cierra a medias y se retoma donde faltaba.
  await closeModal(page);
  await page.getByRole('button',{name:'Seguir paso a paso'}).click();
  await expect(title).toHaveText('Paso 3 de 8');
  for(let step=3;step<=8;step++){
    await expect(title).toHaveText('Paso '+step+' de 8');
    await guide.locator('.guided-option').first().click();
  }
  await expect(guide.getByRole('heading',{name:'Tu PC está listo'})).toBeVisible();
  const total=guide.locator('.guided-foot strong'),actions=guide.locator('.guided-actions');
  await expect(total).toBeInViewport({ratio:1});
  expect(apart(await total.boundingBox(),await actions.boundingBox())).toBe(true);
  await expect(guide.locator('.guided-foot p')).toContainText('Total con envío');
  await expect(page.locator('#real-build-price strong')).toContainText(await total.textContent());
  await expect(page.locator('#real-builder-health')).toHaveText('Todo encaja');
  await expect(page.locator('#guide-resume')).toBeHidden();
  await guide.getByRole('button',{name:'Lista de compra'}).click();
  await expect(page.locator('#shopping-list .shopping-item')).toHaveCount(8);
});

test('sin ofertas se puede elegir en la guía y un conflicto lleva al aviso antes de seguir',async ({page,isMobile})=>{
  await servePrices(page,[]);
  await page.goto(url);
  const price=page.locator('#real-build-price'),guide=page.locator('#guided'),results=page.locator('#real-quick-search-results');
  await expect(price).toContainText('8 piezas sin precio');
  await page.locator('#start-empty').click();
  await expect(guide).toContainText('Sin sugerencias con precio y envío confirmados');
  await expect(guide).not.toContainText('€');
  if(isMobile){
    await closeModal(page);
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await page.locator('.total-bar').getByRole('button',{name:'Elegir piezas'}).tap();
  }
  await guide.locator('.guided-all').click();
  await results.getByRole('button',{name:'Elegir AMD Ryzen 5 7600 en Procesador',exact:true}).click();
  await expect(guide.getByRole('heading',{name:'Elige la placa base'})).toBeVisible();
  await expect(guide.locator('.guided-foot')).toContainText('1 pieza sin precio');
  await expect(guide.locator('.guided-foot')).not.toContainText('€');
  await expect(price).toContainText('7 por elegir · 1 pieza sin precio');
  await guide.locator('.guided-all').click();
  await page.locator('#real-quick-search-input').fill('MSI B550M PRO-VDH WIFI');
  const conflict=results.locator('.real-quick-item').filter({hasText:'MSI B550M PRO-VDH WIFI'}).first();
  await expect(conflict).toContainText('Conflicto');
  await conflict.getByRole('button',{name:/^Elegir/}).click();
  await expect(guide).toBeHidden();
  await expect(page.locator('#build-fix')).toBeFocused();
  await expect(page.locator('#build-fix')).toContainText('sockets distintos');
  await expect(price).toContainText('1 pieza no encaja');
});

test('si falla la descarga de precios se puede explorar y salir del paso con Escape',async ({page})=>{
  await page.route(/\/price-data\.js/,route=>route.abort());
  await page.goto(url);
  await expect(page.locator('#real-build-price')).toContainText('No se pudieron cargar los precios');
  await page.locator('#start-empty').click();
  const guide=page.locator('#guided'),results=page.locator('#real-quick-search-results');
  await expect(guide).toContainText('No se pudieron cargar los precios');
  await guide.locator('.guided-all').press('Enter');
  await expect(results.locator('.real-quick-back')).toHaveText('Volver al paso 1');
  await page.keyboard.press('Escape');
  await expect(results).toBeHidden();
  await page.keyboard.press('ArrowDown');
  await expect(results.locator('.real-quick-back')).toHaveText('Volver a mi PC');
  await results.getByRole('button',{name:'Elegir AMD Ryzen 5 7600 en Procesador',exact:true}).press('Enter');
  await expect(results.locator('.real-quick-next')).toContainText('Siguiente: Tarjeta gráfica');
  await expect(guide).toBeHidden();
});

test('la guía lleva a revisar medidas pendientes aunque estén elegidas las ocho piezas',async ({page})=>{
  await servePrices(page,[]);
  await page.addInitScript(saved=>localStorage.setItem('piezaclave-real-v1',JSON.stringify(saved)),{...fixedBuilds.sff,gpu:'-'});
  await page.goto(url);
  const guide=page.locator('#guided');
  await page.locator('#guide-resume').click();
  await guide.locator('.guided-all').click();
  await page.locator('#real-quick-search-input').fill(pendingGpu.query);
  await page.locator('#real-quick-search-results').getByRole('button',{name:pendingGpu.choose}).click();
  await expect(guide.getByRole('heading',{name:'Revisa tu PC'})).toBeVisible();
  await expect(guide.getByRole('progressbar')).toHaveJSProperty('value',8);
  await guide.getByRole('button',{name:'Revisar compatibilidad'}).click();
  await expect(page.locator('.cart.real-build')).toHaveAttribute('data-dc-tab','compat');
});

test('la guía suma la segunda unidad, agrupa portes y distingue precio, envío y huecos',async ({page})=>{
  const build={...fixedBuilds.am5,board:'-',ssd2:'samsung-990-pro-2tb'};
  const rows=testOffers([build.cpu,build.ssd2,build.gpu]);
  rows[0].shippingCents=rows[1].shippingCents=590;
  rows[2].shippingCents=null;
  await servePrices(page,rows);
  await page.addInitScript(saved=>localStorage.setItem('piezaclave-real-v1',JSON.stringify(saved)),build);
  await page.goto(url);
  const price=page.locator('#real-build-price'),guide=page.locator('#guided');
  await expect(price).toContainText('Subtotal: 206,90 €');
  await expect(price).toContainText('1 por elegir · 5 piezas sin precio · 1 con envío por confirmar · Envío 5,90 €');
  await page.locator('#guide-resume').click();
  await expect(guide.locator('.guided-foot strong')).toHaveText('206,90 €');
  await expect(guide.locator('.guided-foot')).toContainText('5 piezas sin precio · 1 con envío por confirmar');
  await expect(guide.getByRole('progressbar')).toHaveJSProperty('value',7);
  await guide.getByRole('button',{name:'Saltar'}).click();
  await expect(guide.getByRole('progressbar')).toHaveJSProperty('value',7);
  await expect(guide.getByRole('heading',{name:'Te falta 1 pieza'})).toBeVisible();
  expect(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('al caducar una sugerencia abierta desaparece su precio y se mantiene el paso',async ({page})=>{
  const now=Date.now();
  await page.clock.install({time:new Date(now)});
  const [cpu]=testOffers(['ryzen-7600'],now);
  await servePrices(page,[{...cpu,shippingCents:590,expiresAt:new Date(now+60000).toISOString()}]);
  await page.goto(url);
  await page.locator('#start-empty').click();
  const guide=page.locator('#guided'),all=guide.locator('.guided-all');
  await expect(guide.locator('.guided-cost b')).toHaveText('100,00 €');
  await expect(guide.locator('.guided-cost small')).toHaveText('Envío 5,90 €');
  await all.focus();
  await page.clock.fastForward(61000);
  await expect(guide.locator('.guided-option')).toHaveCount(0);
  await expect(guide).not.toContainText('€');
  await expect(all).toBeFocused();
  await expect(page.locator('#dc-modal-title')).toHaveText('Paso 1 de 8');
});

test('las piezas compradas salen de lo que queda por pagar y se recuerdan',async ({page})=>{
  const ids=Object.values(fixedBuilds.am5);
  await servePrices(page,testOffers(ids));
  await page.goto(url);
  await page.locator('#shopping-open').click();
  const list=page.locator('#shopping-list'),total=list.locator('.shopping-total'),bought=list.getByRole('checkbox',{name:/^Comprada: /});
  await expect(total).toContainText('828,00');
  await bought.first().click();
  await expect(list.locator('.shopping-item[data-state="bought"]')).toHaveCount(1);
  await expect(list.locator('.shopping-summary')).toContainText('Te queda por pagar');
  await expect(list.locator('.shopping-bought')).toHaveText('Ya has comprado 1 de 8.');
  await expect(total).toContainText('728,00');
  await page.reload();
  await page.locator('#shopping-open').click();
  await expect(total).toContainText('728,00');
  for(let count=2;count<=8;count++){
    await list.locator('.shopping-item:not([data-state="bought"])').getByRole('checkbox').first().click();
    await expect(list.locator('.shopping-item[data-state="bought"]')).toHaveCount(count);
  }
  await expect(total).toHaveText('Ya lo has comprado todo');
  await bought.first().click();
  await expect(list.locator('.shopping-bought')).toHaveText('Ya has comprado 7 de 8.');
  expect(await list.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('Atrás cierra la ventana abierta en vez de salir de la portada',async ({page})=>{
  await page.goto(url+'/privacidad/');
  await page.goto(url);
  const backdrop=modalBackdrop(page),open=()=>page.locator('#shopping-open').click();
  await open();
  await expect(backdrop).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>history.state?.modal)).toBe('open');
  await page.goBack();
  await expect(backdrop).toBeHidden();
  expect(page.url()).toBe(url+'/');
  // Cerrada con su botón, Atrás vuelve a la página anterior a la primera.
  await open();
  await expect.poll(()=>page.evaluate(()=>history.state?.modal)).toBe('open');
  await closeModal(page);
  await expect(backdrop).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(url+'/privacidad/');
});

test('los precios se recuperan solos si falla la primera descarga',async ({page})=>{
  let asked=0;
  const body='export const publishedPrices='+JSON.stringify(testOffers(Object.values(fixedBuilds.am5)))+';';
  await page.route(/\/price-data\.js/,route=>asked++?route.fulfill({contentType:'text/javascript',body}):route.abort());
  await page.goto(url);
  await expect(page.locator('#real-build-price').getByText('No se pudieron cargar los precios')).toBeVisible();
  await expect(page.locator('#real-build-price')).toContainText('828,00',{timeout:9000});
});

test('sin conexión, el arreglo de un conflicto no se pide en bucle y se puede reintentar',async ({page})=>{
  let asked=0,down=true;
  await page.route(/\/real-cooler-data\.js/,route=>{asked++;return down?route.abort():route.continue();});
  await page.addInitScript(build=>localStorage.setItem('piezaclave-real-v1',JSON.stringify(build)),{...fixedBuilds.am5,board:'msi-b550m-pro-vdh-wifi'});
  await page.goto(url);
  const retry=page.getByRole('button',{name:'Reintentar'}).first();
  await expect(retry).toBeVisible();
  await page.waitForTimeout(800);
  expect(asked).toBeLessThan(6);
  down=false;
  await retry.click();
  await expect(page.getByText('No se pudo buscar el arreglo')).toHaveCount(0);
});

test('dos pestañas abiertas no se borran los montajes ni las piezas',async ({page,context})=>{
  const other=await context.newPage();
  for(const tab of [page,other])await tab.goto(url+'/#real-saved-title');
  const save=async(tab,name)=>{
    await tab.bringToFront();
    await tab.locator('#real-saved-name').fill(name);
    await tab.locator('#real-saved-name').press('Enter');
    await expect(tab.locator('#real-saved-list')).toContainText(name);
  };
  await save(page,'Desde la primera');
  await expect(other.locator('#real-saved-list')).toContainText('Desde la primera');
  await save(other,'Desde la segunda');
  await expect(page.locator('#real-saved-list .saved-build-row')).toHaveCount(2);
  await other.goto(url+'/?anadir=arctic-freezer36-co');
  await expect(page.locator('#real-slot-cooler')).toContainText('Freezer 36 CO');
});

test('no se pierde lo guardado en otra pestaña mientras esta se carga',async ({page,context})=>{
  const other=await context.newPage();
  let release;
  const held=new Promise(resolve=>{release=resolve;});
  await other.route(/\/tab-sync\.js/,async route=>{await held;await route.continue();});
  for(const tab of [page,other])await tab.goto(url+'/#real-saved-title');
  await page.bringToFront();
  await page.locator('#real-saved-name').fill('Desde la primera');
  await page.locator('#real-saved-name').press('Enter');
  await expect(page.locator('#real-saved-list')).toContainText('Desde la primera');
  release();
  await expect(other.locator('#real-saved-list')).toContainText('Desde la primera');
});

test('al volver con un PC propio no se enseña antes el de ejemplo',async ({page})=>{
  let release;
  const held=new Promise(resolve=>{release=resolve;});
  await page.route(/\/real-cpu-data\.js/,async route=>{await held;await route.continue();});
  await page.addInitScript(()=>{
    localStorage.setItem('piezaclave-cover','compact');
    localStorage.setItem('piezaclave-real-v1',JSON.stringify({cpu:'intel-core-i5-13400f',gpu:'-',board:'-',ram:'-',ssd:'-',psu:'-',case:'-',cooler:'-'}));
  });
  await page.goto(url);
  await expect(page.locator('#real-builder-identity')).toHaveText('Cargando tu PC…');
  await expect(page.locator('#real-slot-cpu')).toBeHidden();
  await expect(page.locator('#real-build-price')).toContainText('calculando');
  release();
  await expect(page.locator('#real-slot-cpu')).toContainText('13400F');
  await expect(page.locator('#real-builder-identity')).toContainText('Mi montaje');
});

test('con el teclado, el foco no sale de la ventana abierta',async ({page,isMobile})=>{
  test.skip(isMobile,'el teclado es cosa del ordenador');
  await page.goto(url);
  const inside=()=>page.evaluate(()=>document.querySelector('#dc-backdrop').contains(document.activeElement));
  for(const [open,title] of [['#cover-tool-saved','Mis montajes'],['#upgrade-open','Mejorar mi PC']]){
    const opener=page.locator(open);
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog',{name:title})).toBeVisible();
    await expect.poll(inside).toBe(true);
    await page.keyboard.press('Shift+Tab');
    for(let i=0;i<40;i++){
      await page.keyboard.press('Tab');
      expect(await inside()).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  }
});

test('por juego y FPS empieza por la calidad que no dispara el precio y respeta la elegida a mano',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await openModalWith(page,page.locator('#gaming'),page.locator('#cover-tool-fps'));
  const chips=page.locator('#game-quick-quality .game-chip'), chosen=page.locator('#game-quick-quality [aria-pressed=true]');
  const euros=async locator=>Number((await locator.locator('small').textContent()).replace(/[^\d,]/g,'').replace(',','.'));
  // Fortnite a 1080p es el caso con dos calidades sin trazado de rayos: a 120 FPS la
  // más alta apenas encarece el PC y se queda; a 144 lo encarece demasiado y se baja.
  await page.locator('#game-quick-title').selectOption('Fortnite');
  await page.locator('[data-quick-res="1080p"]').click();
  for(const [fps,position] of [['120',0],['144',1]]){
    await page.locator('[data-quick-fps="'+fps+'"]').click();
    await expect(chips).toHaveCount(2);
    await expect(chips.nth(position)).toBeVisible();
    await expect(chips.nth(position)).toHaveAttribute('aria-pressed','true');
    const cheapest=Math.min(await euros(chips.nth(0)),await euros(chips.nth(1)));
    expect(await euros(chosen)).toBeLessThanOrEqual(cheapest*1.25);
  }
  await chips.nth(0).click();
  const picked=await chosen.evaluate(el=>el.firstChild.textContent);
  await page.locator('[data-quick-fps="120"]').click();
  await page.locator('[data-quick-fps="144"]').click();
  await expect(chosen).toContainText(picked);
  expect(await fitsWidth(page)).toBe(true);
});

test('el PC por presupuesto dice a qué se puede jugar antes de usarlo',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await page.locator('#start-amount-value').fill('1500');
  await page.locator('#start-amount-value').press('Enter');
  const games=page.locator('.budget-start-games');
  await expect(games.getByRole('heading')).toHaveText(/^Para jugar a (?:1080p|1440p|4K)$/);
  expect(await games.getByRole('listitem').count()).toBeGreaterThan(1);
  await expect(games.getByRole('listitem').first()).toHaveText(/\d+ FPS\S.*$/);
  expect(await fitsWidth(page)).toBe(true);
});

test('cambiar de gráfica enseña el cambio de FPS junto al de precio',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await expect(page.locator('#real-build-price')).toContainText('Montaje completo');
  await page.locator('#real-slot-gpu').click();
  const search=page.locator('#real-quick-search input'), fps=page.locator('#real-quick-search-results .fps-delta').first();
  await search.fill('RTX 5080');
  await expect(fps).toContainText(/^\+\d+\s% FPS/);
  await search.fill('RTX 5060 Ti');
  await expect(fps).toContainText(/^−\d+\s% FPS/);
  expect(await fitsWidth(page)).toBe(true);
});

test('mejorar mi PC pregunta qué PC tienes y no toma el ejemplo por tuyo ni toca el montaje',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  const identity=page.locator('#real-builder-identity'), before=await identity.textContent();
  await page.locator('#upgrade-open').click();
  const gpu=page.locator('#upgrade-own-gpu'), idea=page.locator('.upgrade-idea').first();
  await expect(gpu).toBeVisible();
  await expect(page.locator('.upgrade-mine')).toBeHidden();
  await expect(page.locator('#upgrade-ideas')).toContainText('Escribe tu gráfica');
  // Lo que no se reconoce se dice, en lugar de quedarse callado.
  await gpu.fill('la del instituto');
  await gpu.blur();
  await expect(page.locator('#upgrade-own-gpu-state')).toHaveText('No lo reconocemos: elige uno de la lista');
  await gpu.fill('rtx 2060');
  await page.locator('#upgrade-own-cpu').fill('ryzen 5 3600');
  await expect(page.locator('#upgrade-own-gpu-state')).toHaveText('✓ RTX 2060');
  await expect(page.locator('#upgrade-own-cpu-state')).toHaveText('✓ Ryzen 5 3600');
  await page.locator('[data-upgrade-goal="gpu"]').click();
  await expect(idea.locator('.upgrade-idea-gain')).toHaveText(/^\d+ FPS en /);
  await expect(identity).toHaveText(before);
  expect(await fitsWidth(page)).toBe(true);
  await idea.getByRole('button',{name:/^Poner /}).click();
  await expect(identity).toHaveText('Tu PC con la mejora');
  await page.locator('#upgrade-undo').click();
  await expect(identity).toHaveText(before);
});

test('la calculadora de cuello de botella da el veredicto y lleva a las mejoras de esas piezas',async ({page})=>{
  await routePrices(page);
  // La página se genera en el build: aquí se sirve recién generada.
  await page.route(/\/cuello-de-botella\//,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:bottleneckPage('3.49')}));
  await page.goto(url+'/cuello-de-botella/?cpu=ryzen-5500&gpu=RTX+4090&res=1440p');
  await expect(page.locator('.bottleneck-verdict h2')).toContainText(/Pocas pruebas|Rendimiento medido|Posible límite|Referencias de rendimiento|Depende del juego/);
  await expect(page.locator('.bottleneck-games li').first()).toContainText('FPS');
  expect(await fitsWidth(page)).toBe(true);
  await page.getByRole('link',{name:'Explorar mejoras con precio'}).click();
  await expect(page.locator('#upgrade-own-cpu')).toHaveValue('Ryzen 5 5500');
  await expect(page.locator('#upgrade-own-gpu')).toHaveValue('RTX 4090');
  await expect(page.locator('[data-upgrade-goal="auto"]')).toHaveAttribute('aria-pressed','true');
  expect(new URL(page.url()).search).toBe('');
});

test('tras poner una mejora se confirma y solo se compra lo nuevo',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await page.locator('#upgrade-open').click();
  await page.locator('#upgrade-own-gpu').fill('rtx 2060');
  await page.locator('#upgrade-own-cpu').fill('ryzen 5 3600');
  await page.locator('[data-upgrade-goal="gpu"]').click();
  const box=page.locator('#upgrade-ideas');
  await box.getByRole('button',{name:/^Poner /}).first().click();
  await expect(box.getByRole('heading',{name:'Hecho: ya está en tu PC'})).toBeFocused();
  await expect(box.locator('.upgrade-idea')).toHaveCount(1);
  await expect(box.getByRole('link',{name:/^Ver oferta en /})).toHaveText(/^Comprar en /);
  await expect(page.locator('.upgrade-ask')).toBeHidden();
  expect(await fitsWidth(page)).toBe(true);
  await box.getByRole('button',{name:'Buscar otra mejora'}).click();
  await expect(page.locator('.upgrade-ask')).toBeVisible();
  await page.locator('#upgrade-dismiss').click();
  const total=page.locator('#real-build-price');
  const check=async()=>{
    await expect(total).toContainText(/^\s*Total: .*€/);
    await expect(total).toContainText('Solo lo nuevo');
    await expect(total).not.toContainText(/por elegir|sin precio/);
    await expect(page.locator('#real-slot-cpu')).toContainText('Ya lo tienes');
    await expect(page.locator('#real-slot-board')).toContainText('Ya lo tienes');
    await expect(page.locator('#real-builder-health')).toHaveText('Falta comprobar el resto');
  };
  await check();
  await page.reload();
  await check();
  await page.locator('#shopping-open').click();
  await expect(page.locator('#shopping-list .shopping-item')).toHaveCount(1);
  await expect(page.locator('#shopping-list')).toContainText('Total de lo nuevo');
  // Empezar otro PC olvida que lo demás ya se tenía.
  await page.keyboard.press('Escape');
  await page.locator('#start-empty').click();
  await page.locator('#start-confirm button[value="empty"]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#real-slot-board')).toContainText('Sin elegir');
});

test('al volver de una ficha el catálogo sigue abierto, en su página y en la misma tarjeta',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await page.locator('#real-catalog-toggle').click();
  await page.locator('#real-category').selectOption('gpu');
  const label=page.locator('#real-page-label'), toggle=page.locator('#real-catalog-toggle');
  await expect(label).toHaveText(/^Página 1 de \d{2,}$/);
  await page.locator('#real-order').evaluate(select=>{select.value=[...select.options].at(-1).value;select.dispatchEvent(new Event('change',{bubbles:true}));});
  const order=await page.locator('#real-order').inputValue();
  await page.locator('#real-next').click();
  await expect(label).toHaveText(/^Página 2 de/);
  const text=await label.textContent(), card=page.locator('.real-card').nth(5), id=await card.getAttribute('data-part-id');
  // Al pasar página la web sujeta su posición y las fotos aún la mueven: se mide cuando
  // la ficha se queda quieta, que con la máquina cargada tarda más.
  let top;
  await expect(async ()=>{
    await card.evaluate(element=>element.scrollIntoView({block:'center',behavior:'instant'}));
    top=(await boxOf(card)).y;
    await page.waitForTimeout(500);
    expect((await boxOf(card)).y).toBe(top);
  }).toPass();
  await page.evaluate(()=>{location.href='/404.html';});
  await page.waitForURL(/404/);
  // Como el botón Atrás; goBack() de Playwright falla a veces al restaurar la página.
  await page.evaluate(()=>{setTimeout(()=>history.back());});
  await page.waitForURL(url+'/');
  await expect(label).toHaveText(text);
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#real-category')).toHaveValue('gpu');
  await expect(page.locator('#real-order')).toHaveValue(order);
  const same=page.locator('.real-card[data-part-id="'+id+'"]');
  await expect.poll(async()=>Math.abs((await boxOf(same)).y-top)).toBeLessThan(4);
  // Una visita nueva empieza con el catálogo cerrado.
  await page.goto(url);
  await expect(toggle).toHaveAttribute('aria-expanded','false');
});

test('los FPS dicen con qué calidad se midieron',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  const games=page.locator('#real-play .real-play-games li');
  await expect(games.first()).toBeVisible();
  for(const game of await games.all())await expect(game.locator('small')).toHaveText(/\S/);
  await expect(page.locator('#real-play')).not.toContainText('Overkill');
  expect(await fitsWidth(page)).toBe(true);
});

test('las copias guardadas enseñan el total de hoy, sin decir si ha subido o bajado',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await openReview(page,'saved');
  const saved=page.locator('#real-saved'), price=saved.locator('.real-saved-price');
  await saved.getByRole('textbox',{name:'Nombre del montaje'}).fill('Mi copia');
  await saved.getByRole('button',{name:'Guardar copia'}).click();
  await expect(price).toHaveText(/^Hoy [\d.]+ €$/);
  await page.reload();
  await openReview(page,'saved');
  await expect(price).toHaveText(/^Hoy [\d.]+ €$/);
  expect(await fitsWidth(page)).toBe(true);
});

test('el catálogo de gráficas se acota por precio máximo y memoria',async ({page})=>{
  await routePrices(page);
  await page.goto(url+'/#catalogo-real');
  await openDetails(page.locator('#real-advanced'));
  await page.locator('#real-category').selectOption('gpu');
  const all=await page.locator('#real-results').textContent();
  await page.locator('#real-max-price').fill('500');
  await expect(page.locator('#real-results')).not.toHaveText(all);
  await page.locator('#real-gpu-vram-filter').getByRole('radio',{name:'16 GB+',exact:true}).check();
  const cards=page.locator('.real-card');
  await expect(cards.first()).toContainText('RTX 5060 Ti');
  for(const text of await cards.allTextContents())expect(text).toMatch(/RTX 5060 Ti/);
  await page.locator('#real-category').selectOption('cpu');
  await expect(page.locator('#real-gpu-vram-filter')).toBeHidden();
  expect(await fitsWidth(page)).toBe(true);
});

test('recuperar el montaje anterior queda separado de montar desde cero',async ({page})=>{
  await routePrices(page);
  await page.goto(url);
  await page.locator('#start-amount-value').fill('1500');
  await page.locator('#start-amount-value').press('Enter');
  await page.getByRole('button',{name:'Usar este PC',exact:true}).click();
  const [first,second]=await Promise.all(['#start-empty','#undo-empty'].map(id=>page.locator(id).boundingBox()));
  expect(second.y-first.y-first.height).toBeGreaterThanOrEqual(6);
});

test('guías y comparativas se abren desde la cabecera y el buscador lleva a la comparativa',async ({page})=>{
  await page.goto(url);
  const links=page.locator('header .site-links');
  await expect(links.getByRole('link',{name:'Comparativas'})).toBeVisible();
  await page.locator('#real-quick-search-input').fill('rtx 5070 vs rx 9070');
  await expect(page.locator('#real-quick-search-results a.search-shortcut')).toHaveAttribute('href','/comparativas/rtx-5070-vs-rx-9070/');
  await page.locator('#real-quick-search-input').fill('pantalla');
  await expect(page.locator('#real-quick-search-results .search-label')).toContainText('va aparte');
  await expect(page.locator('#real-quick-search-results .real-quick-item')).toHaveCount(0);
  await links.getByRole('link',{name:'Guías'}).click();
  await expect(page.getByRole('heading',{level:1})).toHaveText('Guías de PC gaming');
  await expect(page.locator('.guide-index .duel-list a').first()).toBeVisible();
  await expect(page.locator('header .site-links a').first()).toBeVisible();
});

test('el buscador explica los conflictos y avisos antes de elegir y conserva el montaje',async ({page})=>{
  await servePrices(page,[]);
  await page.goto(url);
  const slot=page.locator('#real-slot-board'),input=page.locator('#real-quick-search-input');
  const current=await slot.locator('.real-slot-model').innerText();
  await slot.click();
  const results=page.locator('#real-quick-search-results');
  await input.fill('MSI B550M PRO-VDH WIFI');
  const board=results.locator('.real-quick-item').filter({hasText:'MSI B550M PRO-VDH WIFI'}).first();
  const pick=board.getByRole('button',{name:/^Elegir/});
  await expect(pick).toHaveAccessibleDescription(/sockets distintos/);
  await expect(board.locator('.real-quick-note > span')).toBeVisible();
  await board.locator('summary').press('Enter');
  await expect(board.getByText(/generación DDR/)).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(pick).toBeFocused();
  await input.fill('ROG STRIX B650E-F GAMING WIFI');
  const pending=results.locator('.real-quick-item').filter({hasText:'ROG STRIX B650E-F GAMING WIFI'}).first();
  await expect(pending.locator('.real-quick-badge')).toHaveText('Con avisos');
  await expect(pending.getByRole('button',{name:/^Elegir/})).toHaveAccessibleDescription(/BIOS/);
  expect(await fitsWidth(page)).toBe(true);
  await results.locator('.real-quick-back').click();
  await expect(slot.locator('.real-slot-model')).toHaveText(current);
});

test('una búsqueda sin coincidencias permite conservar el tipo o buscar en todas las categorías',async ({page})=>{
  await page.goto(url);
  const slot=page.locator('#real-slot-cpu'),input=page.locator('#real-quick-search-input');
  await slot.click();
  const results=page.locator('#real-quick-search-results');
  await input.fill('rtx 5070');
  await expect(results.getByText(/Sin coincidencias en Procesador/)).toBeVisible();
  await expect(results.locator('.real-quick-item')).toHaveCount(0);
  await results.getByRole('button',{name:'Borrar búsqueda'}).click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect(page.locator('#real-quick-filter-label')).toHaveText('Procesador');
  await expect(results.locator('.real-quick-item').first()).toContainText('Ryzen');
  await input.fill('rtx 5070');
  await results.getByRole('button',{name:'Buscar en todas las categorías'}).click();
  await expect(input).toHaveValue('rtx 5070');
  await expect(page.locator('#real-quick-filter-chip')).toBeHidden();
  await expect(results.locator('.real-quick-item').first()).toContainText('RTX 5070');
  await expect(slot.locator('.real-slot-model')).toContainText('Ryzen');
  expect(await fitsWidth(page)).toBe(true);
});

test('el límite de precio separa envío incluido, pendiente y modelos sin oferta',async ({page})=>{
  const [complete,partial]=testOffers([fixedBuilds.am5.gpu,fixedBuilds.am4.gpu]);
  await servePrices(page,[{...complete,shippingCents:349},{...partial,shippingCents:null}]);
  await page.goto(url+'/#catalogo-real');
  await openDetails(page.locator('#real-advanced'));
  const category=page.locator('#real-category'),price=page.locator('#real-max-price'),results=page.locator('#real-results');
  await category.selectOption('gpu');
  await price.fill('100');
  await expect(results).toContainText(/103,49\s€ con envío incluido/);
  await expect(results).toContainText(/101,00\s€ más envío por confirmar/);
  await price.fill('101');
  await expect(results).toContainText('1 modelo');
  await category.selectOption('cpu');
  await expect(results).toContainText('Sin ofertas vigentes');
  await page.locator('#real-empty-action').click();
  await expect(price).toHaveValue('');
  await expect(category).toHaveValue('cpu');
  await expect(page.locator('#real-parts article').first()).toBeVisible();
  expect(await fitsWidth(page)).toBe(true);
});

test('el filtro espera los precios y distingue un fallo de descarga de un límite bajo',async ({page})=>{
  let release;
  const wait=new Promise(resolve=>{release=resolve;});
  await page.route(/\/price-data\.js/,async route=>{await wait;await route.abort();});
  await page.goto(url+'/#catalogo-real',{waitUntil:'domcontentloaded'});
  await openDetails(page.locator('#real-advanced'));
  await page.locator('#real-category').selectOption('cpu');
  const price=page.locator('#real-max-price'),results=page.locator('#real-results');
  await price.fill('100');
  try{await expect(results).toContainText('Cargando precios');}finally{release();}
  await expect(results).toContainText('No se pudieron cargar los precios');
  await expect(price).toHaveValue('100');
  await expect(page.locator('#real-empty-action')).toContainText('Quitar precio máximo');
});

for(const [name,pattern] of [['app.js',/\/app\.js(?:\?[^#]*)?$/],['un módulo del que depende',/\/dom-utils\.js(?:\?[^#]*)?$/]]){
  test('si no llega '+name+', la portada lo dice y «Recargar» la recupera',async ({page})=>{
    await page.route(pattern,route=>route.abort());
    await page.goto(url);
    const alert=page.locator('#load-error');
    await expect(alert).toContainText('El configurador no ha cargado');
    await expect(page.locator('#real-build-price')).toHaveText('Total no disponible.');
    await page.unroute(pattern);
    await alert.getByRole('button',{name:'Recargar'}).click();
    await expect(page.locator('#real-build-slots .real-slot')).toHaveCount(8);
    await expect(alert).toBeHidden();
  });
}

test('cada casilla dice su precio y un montaje a medias no anuncia datos que faltan',async ({page})=>{
  await servePrices(page,testOffers(Object.values(fixedBuilds.am5)));
  await page.goto(url);
  await expect(page.locator('#load-error')).toBeHidden();
  const cpu=page.locator('#real-slot-cpu');
  const price=await cpu.locator('.real-slot-price').textContent();
  expect(price).toMatch(/€/);
  await expect(cpu).toHaveAccessibleName(new RegExp('Cambiar Procesador: .+ · '+price.replace(/[.()+]/g,'\\$&')));
  await page.locator('#start-empty').click();
  await expect(page.locator('#guided')).toBeVisible();
  await page.locator('#dc-modal-close').click();
  await expect(cpu).toHaveAccessibleName('Añadir Procesador: Sin elegir');
  await expect(page.locator('#kpi-clearance-value')).toHaveText('Elige la caja');
  await expect(page.locator('#kpi-clearance-btn')).toHaveAttribute('data-tone','ok');
  await expect(page.locator('#kpi-energy-value')).toHaveText('Faltan piezas');
  await expect(page.locator('#kpi-energy-btn')).toHaveAttribute('data-tone','ok');
});

test('al cambiar una pieza con el dedo, la lista llega hasta abajo de la pantalla',async ({page,isMobile})=>{
  test.skip(!isMobile,'solo en móvil');
  await page.goto(url);
  await page.locator('#real-slot-gpu').tap();
  const results=page.locator('#real-quick-search-results');
  await expect(results).toBeVisible();
  const box=await results.boundingBox(),viewport=page.viewportSize();
  expect(box.y+box.height).toBeLessThanOrEqual(viewport.height);
  expect(box.height).toBeGreaterThan(viewport.height*0.75);
  // La altura no depende del foco: moverlo dentro de la lista no desplaza sus botones.
  // Se mide dentro de la lista, porque enfocar puede desplazar la página entera.
  const all=results.locator('.real-quick-all');
  const layout=()=>results.evaluate(list=>({
    height:list.getBoundingClientRect().height,
    button:Math.round(list.querySelector('.real-quick-all').getBoundingClientRect().y-list.getBoundingClientRect().y)
  }));
  const opened=await layout();
  await all.focus();
  expect(await layout()).toEqual(opened);
  // Con el buscador enfocado sale el teclado: altura normal, también estable.
  await page.locator('#real-quick-search-input').tap();
  const typing=await layout();
  await all.focus();
  expect(await layout()).toEqual(typing);
});

test('una foto que no carga en las guías deja «Sin foto»',async ({page})=>{
  await page.goto(url);
  const {guidesIndexPage}=await import('../scripts/generate-static.mjs');
  const [tile]=guidesIndexPage('3.49').match(/<span class="photo-tile"><img [^>]+><\/span>/);
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,route=>route.abort());
  await page.setContent('<link rel="stylesheet" href="'+url+'/static.css">'+tile.replace('loading="lazy"','loading="eager"'));
  const img=page.locator('.photo-tile img');
  await expect(img).toHaveAttribute('data-failed','');
  await expect(img).toBeHidden();
  expect(await page.locator('.photo-tile').evaluate(el=>getComputedStyle(el,'::after').content)).toBe('"Sin foto"');
});

test('benchmark RT obligatorio no entra en sin RT y recientes recupera Ragnarök 4K',async ({page})=>{
  await page.goto(url+'/#real-builder');
  await openGaming(page);
  await page.fill('#game-search','star wars outlaws');
  await page.locator('[data-game-rt="off"]').click();
  await expect(page.locator('#game-title')).toBeDisabled();
  await page.locator('[data-game-rt="on"]').click();
  await expect(page.locator('#game-title')).toBeEnabled();
  await expect(page.locator('#game-title option')).toHaveCount(7);
  await page.locator('#game-filters-clear').click();
  await page.fill('#game-search','ragnarok');
  await page.locator('[data-game-res="4K"]').click();
  await page.locator('#game-recent').click();
  await expect(page.locator('#game-title option')).toHaveCount(1);
  await expect(page.locator('#game-title')).toContainText('TechSpot 04/2025');
  await expect(page.locator('#game-profile')).toContainText('4K');
  expect(await fitsWidth(page)).toBe(true);
});
