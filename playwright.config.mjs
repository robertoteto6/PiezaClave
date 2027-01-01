import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/browser.mjs',
  // Todo vive en un archivo: sin esto cada tamaño de pantalla iría en un solo proceso.
  fullyParallel: true,
  workers: '100%',
  // Con todos los núcleos ocupados algunos pasos van lentos; el margen no alarga lo que pasa.
  timeout: 45000,
  forbidOnly: Boolean(process.env.CI),
  // Un fallo aislado por carga no obliga a repetir toda la batería: si pasa a la
  // segunda sale listado como «flaky», que conviene revisar.
  retries: 1,
  reporter: 'list',
  // Un control que no aparece falla a los 15 s, con su nombre, sin agotar el tiempo del test.
  // La traza encarece cada prueba: solo se graba al repetir una que ha fallado.
  use: {browserName:'chromium', reducedMotion:'reduce', trace:'on-first-retry', actionTimeout:15000},
  projects: [
    {name:'escritorio', use:{viewport:{width:1440,height:900}}},
    {name:'movil', use:{viewport:{width:375,height:812}, isMobile:true, hasTouch:true}},
    // Las marcadas con @ancho-propio ya se ejecutan idénticas en «movil».
    {name:'movil-estrecho', grepInvert:/@ancho-propio/, use:{viewport:{width:320,height:680}, isMobile:true, hasTouch:true}}
  ]
});
