import {once} from 'node:events';
import {test, expect} from '@playwright/test';
import {server} from '../server.mjs';

let url;
test.beforeAll(async ()=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  url='http://127.0.0.1:'+server.address().port;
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
  const cpu=page.locator('input[name="part-cpu"]:checked');
  await expect(cpu).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('input[name="part-cpu"][value="cpu5"]')).toBeChecked();
  const sorting=page.getByRole('combobox',{name:'Ordenar por'});
  await sorting.focus();
  if(isMobile){
    await expect.poll(()=>sorting.evaluate(el=>{
      const control=el.getBoundingClientRect();
      const bar=document.querySelector('.mobile-cart').getBoundingClientRect();
      return control.top>=0&&control.bottom<=bar.top;
    })).toBe(true);
  }
  await sorting.press('End');
  await expect(sorting).toHaveValue('price');
});
