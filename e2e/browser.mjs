import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {test, expect} from '@playwright/test';
import {server} from '../server.mjs';
import {realProducts,realPageSize} from '../public/real-catalog.js';

let url;
test.beforeAll(async ()=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  url='http://127.0.0.1:'+server.address().port;
});
test('catálogo real: ficha oficial, búsqueda por SKU, incompatibilidad, preset y persistencia',async ({page})=>{
  await page.goto(url);
  await page.getByRole('link',{name:/Explorar el catálogo/}).click();
  const catalog=page.getByRole('region',{name:'Componentes reales'});
  await expect(catalog.getByRole('article')).toHaveCount(realPageSize);
  await expect(catalog.getByRole('link',{name:/Ficha oficial de ASUS Dual GeForce RTX 5070/})).toHaveAttribute('href',/^https:\/\/www\.asus\.com\//);
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('MZ-V9P2T0BW');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await expect(catalog.getByRole('article')).not.toContainText('€');
  await search.fill('100-100000927BOX');
  const alternate=catalog.getByRole('button',{name:/Elegir AMD Ryzen 5 5600/});
  await expect(alternate).toHaveAccessibleDescription(/zócalos distintos/);
  await alternate.click();
  await expect(page.locator('#real-checks')).toContainText('zócalos distintos');
  await expect(page.locator('#compat')).toContainText('Sin conflictos');
  await catalog.getByRole('button',{name:/AM4 · RTX 5060/}).click();
  await expect(page.locator('#real-checks')).toContainText('Sin conflictos');
  await page.reload();
  await expect(catalog.getByRole('button',{name:/AM4 · RTX 5060/})).toHaveAttribute('aria-pressed','true');
  const download=page.waitForEvent('download');
  await catalog.getByRole('button',{name:'Descargar lista de piezas'}).click();
  const file=await download;
  expect(file.suggestedFilename()).toBe('PiezaClave-componentes-reales.txt');
  const list=await readFile(await file.path(),'utf8');
  expect(list).toMatch(/DUAL-RTX5060-O8G/);
  expect(list).not.toContain('€');
  await catalog.getByRole('combobox',{name:'Tipo de pieza'}).selectOption('gpu');
  await expect(catalog.getByRole('article')).toHaveCount(Math.min(realPageSize,realProducts.filter(p=>p.type==='gpu').length));
  await search.fill('inexistente');
  await expect(page.locator('#real-results')).toContainText('No hay modelos');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
});

test('catálogo ampliado: paginación, marca, año y fichas que no se pueden añadir',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Componentes reales'});
  const first=catalog.getByRole('article').first();
  const firstName=await first.getByRole('heading').innerText();
  await catalog.getByRole('button',{name:'Siguiente',exact:true}).click();
  await expect(first.getByRole('heading')).not.toHaveText(firstName);
  await catalog.getByRole('button',{name:'Anterior',exact:true}).click();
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
test('los HDD aparecen y se añaden al montaje con resumen SATA',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Componentes reales'});
  await catalog.getByRole('searchbox',{name:/Buscar por modelo/}).fill('ST8000DM004');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await catalog.getByRole('button',{name:/Elegir Seagate BarraCuda 8 TB/}).click();
  await expect(page.locator('#real-checks')).toContainText('Sin conflictos');
  await catalog.getByText('Ver las piezas seleccionadas', {exact:true}).click();
  await expect(page.locator('#real-summary')).toContainText('Seagate BarraCuda 8 TB');
});
test('el montaje distingue una incompatibilidad de un cable de GPU por comprobar',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Componentes reales'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await search.fill('GV-R9070GAMING OC-16GD');
  await catalog.getByRole('button',{name:/Elegir Gigabyte Radeon RX 9070/}).click();
  await expect(page.locator('#real-checks')).toContainText('Quedan datos por comprobar');
  await expect(page.locator('#real-checks')).toContainText('cables PCIe independientes');
  await search.fill('VERTEX GX ATX 3.1 750 W');
  await catalog.getByRole('button',{name:/Elegir Seasonic VERTEX GX 750 W/}).click();
  await expect(page.locator('#real-checks')).toContainText('Sin conflictos');
});
test('enlace directo a una ficha sin cambiar el montaje y búsqueda de referencias sin guiones',async ({page})=>{
  await page.goto(url+'/?pieza=samsung-990-pro-2tb#catalogo-real');
  const catalog=page.getByRole('region',{name:'Componentes reales'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  await expect(search).toHaveValue('MZ-V9P2T0BW');
  await expect(catalog.getByRole('article').first()).toContainText('990 PRO 2 TB');
  await catalog.getByText('Ver las piezas seleccionadas',{exact:true}).click();
  await expect(page.locator('#real-summary')).toContainText('Samsung 990 PRO 1 TB');
  await catalog.getByRole('button',{name:'Limpiar filtros',exact:true}).click();
  await expect(search).toBeFocused();
  await expect(page).not.toHaveURL(/pieza=/);
  await search.fill('mzv9p2t0bw');
  await expect(catalog.getByRole('article').first()).toContainText('990 PRO 2 TB');
  await catalog.getByRole('button',{name:/Copiar enlace de ficha: Samsung 990 PRO 2 TB/}).click();
  await expect(page.locator('#real-share-status')).toContainText(/Enlace de la ficha copiado|Copia el enlace seleccionado/);
  const fallback=catalog.getByRole('textbox',{name:'Enlace a la ficha del componente'});
  if(await fallback.isVisible())await expect(fallback).toHaveValue(new RegExp('pieza=samsung-990-pro-2tb'));
});
test('filtro para mi montaje: oculta avisos, se actualiza al cambiar la fuente y no cambia por sí solo el montaje',async ({page})=>{
  await page.goto(url+'/#catalogo-real');
  const catalog=page.getByRole('region',{name:'Componentes reales'});
  const search=catalog.getByRole('searchbox',{name:/Buscar por modelo/});
  const filter=catalog.getByRole('checkbox',{name:/Sin conflictos ni avisos/});
  await search.fill('GV-R9070GAMING OC-16GD');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await filter.check();
  await expect(catalog.getByRole('article')).toHaveCount(0);
  await expect(page.locator('#real-compat-filter-status')).toContainText('1 ficha oculta');
  await expect(page.locator('#real-checks')).toContainText('Sin conflictos');
  await search.fill('VERTEX GX ATX 3.1 750 W');
  const psu=catalog.getByRole('button',{name:/Elegir Seasonic VERTEX GX 750 W/});
  await psu.focus();
  await psu.press('Enter');
  await expect(psu).toBeFocused();
  await search.fill('GV-R9070GAMING OC-16GD');
  await expect(catalog.getByRole('article')).toHaveCount(1);
  await expect(catalog.getByRole('button',{name:/Elegir Gigabyte Radeon RX 9070/})).toHaveAttribute('aria-pressed','false');
  await catalog.getByRole('button',{name:/AM5 · RTX 5070/}).click();
  await expect(catalog.getByRole('article')).toHaveCount(0);
  await catalog.getByRole('button',{name:'Limpiar filtros'}).click();
  await expect(filter).not.toBeChecked();
});
test.afterAll(async ()=>{
  if(server.listening)await new Promise((resolve,reject)=>{
    server.close(error=>error?reject(error):resolve());
  });
});

test('montaje, incompatibilidad, preset y presupuesto',async ({page,isMobile})=>{
  await page.goto(url);
  await expect(page).toHaveTitle(/^PiezaClave/);
  await expect(page.locator('#parts fieldset')).toHaveCount(8);
  await expect(page.locator('#parts input:checked')).toHaveCount(8);
  await expect(page.getByRole('button',{name:'Equilibrado',exact:true})).toHaveAccessibleDescription(/AM4.*8 GB.*697,90/);
  const compatibility=page.locator('#compat');
  await expect(compatibility).toContainText('Sin conflictos');
  await page.locator('.part-choice').filter({has:page.locator('input[name="part-cpu"][value="cpu5"]')}).click();
  await expect(compatibility).toContainText(/zócalos distintos/);
  const preset=page.getByRole('button',{name:'Mayor potencia'});
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed','true');
  await expect(compatibility).toContainText('Sin conflictos');
  const cartLink=page.locator('.mobile-cart a');
  if(isMobile){
    await expect(cartLink).toBeVisible();
    await cartLink.click();
    await expect(page).toHaveURL(/#comparar$/);
    await expect(cartLink).toBeHidden();
    await expect(page.getByRole('link',{name:/Volver a elegir piezas/})).toBeVisible();
  }else await expect(cartLink).toBeHidden();
  const budget=page.getByRole('spinbutton',{name:'Presupuesto'});
  await budget.click();
  await budget.fill('300');
  await budget.press('Tab');
  await expect(page.locator('#budget-status')).toContainText('por encima');
  const reset=page.getByRole('button',{name:'Restablecer'});
  const cancelled=page.waitForEvent('dialog').then(dialog=>dialog.dismiss());
  await Promise.all([cancelled,reset.click()]);
  await expect(budget).toHaveValue('300');
  const confirmed=page.waitForEvent('dialog').then(async dialog=>{
    const message=dialog.message();
    await dialog.accept();
    return message;
  });
  const [resetPrompt]=await Promise.all([confirmed,reset.click()]);
  expect(resetPrompt).toMatch(/presupuesto inicial/);
  await expect(budget).toHaveValue('1000');
  await expect(compatibility).toContainText('Sin conflictos');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('navegación por teclado y controles sin solapamiento',async ({page,isMobile})=>{
  await page.goto(url);
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip')).toBeFocused();
  const preset=page.getByRole('button',{name:'Mayor potencia'});
  await preset.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('searchbox',{name:'Buscar componentes'})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button',{name:'Limpiar',exact:true})).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('checkbox',{name:'Ocultar alternativas que añaden conflictos'})).toBeFocused();
  const links=page.getByRole('navigation',{name:'Ir a un tipo de componente'}).getByRole('button');
  await expect(links).toHaveCount(8);
  for(let i=0;i<8;i++){
    await page.keyboard.press('Tab');
    await expect(links.nth(i)).toBeFocused();
  }
  await page.keyboard.press('Tab');
  const cpu=page.locator('input[name="part-cpu"]:checked');
  await expect(cpu).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('input[name="part-cpu"][value="cpu5"]')).toBeChecked();
  const sorting=page.getByRole('combobox',{name:'Ordenar por'});
  await sorting.focus();
  if(isMobile){
    await expect.poll(()=>sorting.evaluate(el=>{
      const control=el.getBoundingClientRect();
      const bar=document.querySelector('.mobile-cart');
      const limit=bar.getClientRects().length?bar.getBoundingClientRect().top:window.innerHeight;
      return control.top>=0&&control.bottom<=limit;
    })).toBe(true);
  }
  await sorting.press('End');
  await expect(sorting).toHaveValue('price');
});

test('buscar piezas por categoría o especificación no altera el montaje',async ({page})=>{
  await page.goto(url);
  const search=page.getByRole('searchbox',{name:'Buscar componentes'});
  const results=page.locator('#part-search-status');
  const current=page.locator('input[name="part-cpu"][value="cpu4"]');
  await search.fill('grafica');
  await expect(results).toHaveText('2 coincidencias.');
  await expect(page.locator('#parts fieldset:visible')).toHaveCount(1);
  await expect(page.getByText('Pixel 16 Demo',{exact:true})).toBeVisible();
  await search.fill('32gb');
  await expect(results).toContainText('1 coincidencia.');
  await expect(page.getByText('Kit Demo 32 GB',{exact:true})).toBeVisible();
  await search.fill('AM5 105');
  await expect(results).toContainText('1 coincidencia.');
  await expect(page.getByText('Core Demo 5 · AM5',{exact:true})).toBeVisible();
  await expect(current).toBeVisible();
  await expect(current).toBeChecked();
  const total=await page.locator('#build-summary').textContent();
  await search.fill('modelo inexistente');
  await expect(results).toContainText('No hay coincidencias');
  await expect(page.locator('#parts fieldset:visible')).toHaveCount(0);
  await expect(page.locator('#build-summary')).toHaveText(total);
  await page.getByRole('button',{name:'Limpiar',exact:true}).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(page.locator('#parts fieldset:visible')).toHaveCount(8);
  await expect(current).toBeChecked();
});

test('el filtro previene conflictos nuevos y los avisos llevan a la pieza',async ({page})=>{
  await page.goto(url);
  const filter=page.getByRole('checkbox',{name:'Ocultar alternativas que añaden conflictos'});
  const alternative=page.locator('#parts').getByText('Core Demo 5 · AM5',{exact:true});
  await filter.check();
  await expect(alternative).toBeHidden();
  await expect(page.locator('#parts').getByText('Core Demo 4 · AM4',{exact:true})).toBeVisible();
  await filter.uncheck();
  await alternative.click();
  const compat=page.locator('#compat');
  await expect(compat).toContainText('zócalos distintos');
  const search=page.getByRole('searchbox',{name:'Buscar componentes'});
  await search.fill('disipador');
  await expect(page.locator('#part-board')).toBeHidden();
  await compat.getByRole('button',{name:'Ver placa base',exact:true}).click();
  await expect(search).toHaveValue('');
  await expect(page.locator('#part-board')).toBeVisible();
  await expect(page.locator('#part-board input:checked')).toBeFocused();
  await expect(compat).toContainText('zócalos distintos');
  const issue=compat.locator('li').filter({hasText:'zócalos distintos'});
  await issue.getByRole('button',{name:'Cambiar a Core Demo 4 · AM4',exact:true}).click();
  await expect(compat).toContainText('Sin conflictos');
  await expect(compat).toBeFocused();
  await expect(page.locator('input[name="part-cpu"][value="cpu4"]')).toBeChecked();
});
test('compara coste entregado, envíos y datos ausentes de los premontados',async ({page})=>{
  await page.goto(url);
  const plan=page.getByRole('region',{name:'Comparación de compra por piezas'});
  const split=plan.locator('[data-option="split"]');
  const single=plan.locator('[data-option="single"]');
  await expect(plan).toContainText(/Repartir ahorra 4,05/);
  await expect(split).toContainText('2 tiendas · 2 envíos');
  await expect(single).toContainText('Todo en Tienda demo B');
  await expect(single).toContainText('1 tienda · 1 envío');
  const current=page.locator('.current-build');
  await current.getByText('Ver las piezas de mi montaje',{exact:true}).click();
  await expect(current.locator('li:visible')).toHaveCount(8);
  await current.getByRole('button',{name:'Cambiar tarjeta gráfica',exact:true}).click();
  await expect(page.locator('#part-gpu input:checked')).toBeFocused();
  await expect(current.locator('li')).toHaveCount(8);
  await split.getByText('Ver piezas y envío por tienda',{exact:true}).click();
  await expect(split.locator('.order-group:visible')).toHaveCount(2);
  await expect(split.locator('li:visible')).toHaveCount(8);
  const delta=page.locator('.match').filter({has:page.getByRole('heading',{name:'PC Delta (demo)'})});
  await delta.getByText('Ver diferencias con mi montaje',{exact:true}).click();
  await expect(delta.locator('.spec-diff:visible')).toHaveCount(4);
  await expect(delta.getByText('No indicado en la ficha')).toBeVisible();
  await page.getByRole('combobox',{name:'Ordenar por'}).selectOption('price');
  await expect(delta.getByText('No indicado en la ficha')).toBeVisible();
  await page.getByRole('button',{name:'Mayor potencia'}).click();
  await page.getByText('Ver precio de la cesta por tienda',{exact:true}).click();
  await expect(page.locator('.all-store-prices li').filter({hasText:'Tienda demo B'})).toContainText('Incompleta: 1 sin stock');
});

test('guarda dos montajes, recupera el presupuesto y no sobrescribe al repetir nombre',async ({page})=>{
  await page.goto(url);
  const panel=page.locator('.saved-builds');
  const budget=page.getByRole('spinbutton',{name:'Presupuesto'});
  await budget.fill('850');
  await budget.press('Tab');
  await panel.getByText('Mis montajes guardados',{exact:true}).click();
  const name=panel.getByRole('textbox',{name:'Nombre del montaje'});
  const save=panel.getByRole('button',{name:'Guardar',exact:true});
  await name.fill('PC 1080p');
  await save.click();
  await expect(panel.getByRole('status')).toContainText('Montaje guardado: PC 1080p');
  await page.getByRole('button',{name:'Mayor potencia'}).click();
  await budget.fill('1500');
  await budget.press('Tab');
  await name.fill('pc 1080p');
  await save.click();
  await expect(panel.getByRole('status')).toContainText('Ya existe');
  await name.fill('PC 1440p');
  await save.click();
  await expect(panel.locator('li')).toHaveCount(2);
  await page.reload();
  await panel.getByText('Mis montajes guardados',{exact:true}).click();
  await panel.getByRole('button',{name:'Cargar PC 1080p'}).click();
  await expect(budget).toHaveValue('850');
  await expect(page.getByRole('button',{name:'Equilibrado'})).toHaveAttribute('aria-pressed','true');
  await panel.getByRole('button',{name:'Cargar PC 1440p'}).click();
  await expect(budget).toHaveValue('1500');
  await expect(page.getByRole('button',{name:'Mayor potencia'})).toHaveAttribute('aria-pressed','true');
  const approve=page.waitForEvent('dialog').then(dialog=>dialog.accept());
  await Promise.all([approve,panel.getByRole('button',{name:'Eliminar PC 1440p'}).click()]);
  await expect(panel.locator('li')).toHaveCount(1);
  await expect(budget).toHaveValue('1500');
});

test('descarga e importa el mismo montaje sin aceptar archivos inválidos',async ({page})=>{
  await page.goto(url);
  const preset=page.getByRole('button',{name:'Mayor potencia',exact:true});
  await preset.click();
  const budget=page.getByRole('spinbutton',{name:'Presupuesto'});
  await budget.fill('1375');
  await budget.press('Tab');
  const [download]=await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button',{name:'Descargar montaje'}).click()
  ]);
  expect(download.suggestedFilename()).toBe('PiezaClave-montaje.json');
  const content=await readFile(await download.path());
  await page.getByRole('button',{name:'Equilibrado',exact:true}).click();
  await budget.fill('850');
  await budget.press('Tab');
  await page.locator('#import-build-file').setInputFiles({name:'invalido.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await expect(page.locator('#build-feedback')).toContainText('No se ha cambiado');
  await expect(budget).toHaveValue('850');
  const [picker]=await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button',{name:'Importar montaje'}).click()
  ]);
  await picker.setFiles({name:'PiezaClave-montaje.json',mimeType:'application/json',buffer:content});
  await expect(preset).toHaveAttribute('aria-pressed','true');
  await expect(budget).toHaveValue('1375');
  await expect(page.locator('#build-feedback')).toContainText('Montaje importado');
});

test('sugiere un montaje compatible sin rebasar el presupuesto ni perder el límite',async ({page})=>{
  await page.goto(url);
  const budget=page.getByRole('spinbutton',{name:'Presupuesto'});
  await budget.fill('250');
  await budget.press('Tab');
  await expect(page.locator('#budget-error')).toContainText('Se mantiene tu presupuesto anterior');
  await expect(budget).toHaveValue('1000');
  await budget.fill('300');
  await budget.press('Tab');
  await expect(page.locator('#budget-error')).toBeEmpty();
  await page.getByText('No sé qué piezas elegir',{exact:true}).click();
  const suggest=page.getByRole('button',{name:'Sugerir para mi presupuesto'});
  const apply=page.getByRole('button',{name:'Aplicar sugerencia'});
  await suggest.click();
  await expect(page.locator('#budget-proposal-status')).toContainText(/más barato cuesta 697,90/);
  await expect(apply).toBeHidden();
  await budget.fill('1300');
  await budget.press('Tab');
  await suggest.click();
  await expect(page.locator('#budget-proposal')).toContainText(/1092,90|1[.\s]092,90/);
  await expect(page.getByRole('button',{name:'Equilibrado',exact:true})).toHaveAttribute('aria-pressed','true');
  await apply.click();
  await expect(page.getByRole('button',{name:'Mayor potencia',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#compat')).toContainText('Sin conflictos');
  await expect(budget).toHaveValue('1300');
  await budget.fill('1100');
  await budget.press('Tab');
  await expect(apply).toBeHidden();
  await expect(page.locator('#budget-proposal-status')).toContainText('Vuelve a calcular');
});
